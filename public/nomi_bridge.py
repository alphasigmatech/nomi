"""Nomi read-only MT5 bridge for Windows. No account or order API is used."""
import argparse
import getpass
import json
import os
from pathlib import Path
import re
import secrets
import time
from urllib import request, error

URL = "https://nomi-pied.vercel.app/api/bridge"
SYMBOLS = ("XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "BTCUSD", "XAGUSD", "USOIL")
FRAMES = {300:"M5",900:"M15",3600:"H1",14400:"H4",86400:"D1",604800:"W1"}


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def send(token, packet):
    req = request.Request(URL, json.dumps(packet, allow_nan=False).encode(), {
        "Content-Type":"application/json", "Authorization":"Bearer " + token})
    try:
        with request.build_opener(NoRedirect).open(req, timeout=15) as reply:
            return json.load(reply)
    except error.HTTPError as exc:
        if exc.code == 401:
            raise SystemExit("Pairing expired or device revoked. Check the Nomi dashboard.") from None
        if 400 <= exc.code < 500 and exc.code != 429:
            raise SystemExit("Data rejected. Check the broker symbols, prices and UTC offset.") from None
        raise


def pairing(path, pair, config):
    import win32crypt
    if pair:
        code = getpass.getpass("One-time Nomi pairing code (hidden): ").strip()
        if not re.fullmatch("[0-9a-f]{32}", code):
            raise SystemExit("Invalid code format.")
        token = secrets.token_hex(32)
        encrypted = win32crypt.CryptProtectData(json.dumps([token,config]).encode(), "Nomi", None,None,None,0)
        path.parent.mkdir(parents=True, exist_ok=True)
        pending = path.with_suffix(".pending")
        pending.write_bytes(encrypted)
        try:
            send(token, {"kind":"claim","code":code})
        except OSError:
            # The server might have committed a claim before the response was lost.
            send(token, {"kind":"resume"})
        pending.replace(path)
    if not path.exists():
        raise SystemExit("First run requires --pair. Generate a code in Admin > Data Bridge.")
    stored = win32crypt.CryptUnprotectData(path.read_bytes(),None,None,None,0)[1]
    return json.loads(stored.decode())


def quotes(mt, mapping, offset, now):
    out = {}
    for symbol, name in mapping.items():
        tick = mt.symbol_info_tick(name)
        if tick is None or not 0 < tick.bid <= tick.ask:
            continue
        stamp = int(tick.time)-offset
        if stamp > now+10:
            raise SystemExit("Future quote. Check --offset-minutes and system time.")
        out[symbol] = [stamp,float(tick.bid),float(tick.ask)]
    return out


def candles(mt, name, period, offset, since, now, repair=False):
    count = 5000 if repair or not since else min(5000,max(3, (now-since)//period+2))
    rows = mt.copy_rates_from_pos(name,getattr(mt,"TIMEFRAME_"+FRAMES[period]),1,count)
    if rows is None or not len(rows):
        return []
    out = []
    for row in rows:
        t = int(row["time"])-offset
        if t+period>now or (not repair and t<=since):
            continue
        out.append([t,*[float(row[k]) for k in ("open","high","low","close")],int(row["tick_volume"])])
    return sorted(out)


def sync(mt, mapping, offset, post, clock=time.time):
    marks = post({"kind":"resume"})
    last = -100
    def pulse():
        nonlocal last
        now = int(clock())
        if now-last<5:
            return
        status = mt.terminal_info()
        ok = bool(status and status.connected)
        post({"kind":"heartbeat","connected":ok,"quotes":quotes(mt,mapping,offset,now) if ok else {}})
        last = now
        if not ok:
            raise ConnectionError()
    pulse()
    for s,name in mapping.items():
        if not mt.symbol_select(name,True):
            print("Missing symbol:",name)
    checked = {}
    repair_at = int(clock())+86400
    while True:
        pulse()
        now = int(clock())
        repair = now >= repair_at
        for s,name in mapping.items():
            for period in FRAMES:
                key = s+":"+str(period)
                if not repair and checked.get(key)==now//60:
                    continue
                checked[key] = now//60
                rows = candles(mt,name,period,offset,marks.get(key,0),now,repair)
                for i in range(0,len(rows),500):
                    pulse()
                    batch=rows[i:i+500]
                    post({"kind":"bars","symbol":s,"period":period,"bars":batch})
                    marks[key] = batch[-1][0]
        if repair:
            repair_at = now+86400
        time.sleep(1)


def main():
    import MetaTrader5 as mt
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pair",action="store_true")
    parser.add_argument("--symbols",default="XAUUSD",help="Comma-separated canonical=broker symbols")
    parser.add_argument("--offset-minutes",type=int,default=0)
    args = parser.parse_args()
    mapping = {}
    for pair in args.symbols.split(","):
        s,_,name = pair.strip().partition("=")
        if s not in SYMBOLS or s in mapping:
            parser.error("Supported instruments: "+", ".join(SYMBOLS))
        mapping[s] = name or s
    if not args.pair and (args.symbols!="XAUUSD" or args.offset_minutes):
        parser.error("Settings are saved during pairing. Revoke in Nomi before remapping.")
    path=Path(os.environ["LOCALAPPDATA"])/"Nomi"/"device.bin"
    token,(mapping,offset)=pairing(path,args.pair,[mapping,args.offset_minutes*60])
    print("Read-only feed:",", ".join(mapping),"| Ctrl+C to stop")
    delay=2
    while True:
        start=time.monotonic()
        try:
            if not mt.initialize():
                send(token,{"kind":"heartbeat","connected":False,"quotes":{}})
                raise ConnectionError()
            sync(mt,mapping,offset,lambda packet:send(token,packet))
        except (OSError,ValueError,RuntimeError):
            if time.monotonic()-start>60:
                delay=2
            print("Connection interrupted. Retrying in",delay,"seconds.")
        finally:
            mt.shutdown()
        time.sleep(delay)
        delay=min(60,delay*2)


if __name__=="__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("Bridge stopped.")
