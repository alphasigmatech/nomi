from pathlib import Path
from types import SimpleNamespace as NS
import runpy
import tempfile
import json

export = runpy.run_path("public/nomi_mt5.py")
account = NS(login=55555, server="Private", name="Hidden", currency="USD",
             balance=1000, equity=1010, margin_free=950, profit=10)
positions = [NS(symbol="XAUUSD", type=1, volume=.1, price_open=2300, price_current=2299, profit=10)]
terminal = NS(terminal_info=lambda: NS(connected=True), account_info=lambda: account,
              positions_get=lambda: positions, POSITION_TYPE_BUY=0, POSITION_TYPE_SELL=1)
identity = account.login, account.server
data = export["snapshot"](terminal, identity)
assert data["positions"][0]["side"] == "Short"
with tempfile.TemporaryDirectory() as folder:
    path = Path(folder) / "nomi-mt5.json"
    export["write_snapshot"](data, path)
    raw = path.read_text()
    assert json.loads(raw)==data and all(s not in raw for s in ["55555","Hidden","Private"])
    positions.clear()
    export["write_snapshot"](export["snapshot"](terminal, identity),path)
    assert not json.loads(path.read_text())["positions"]
    account.login += 1
    try:
        export["snapshot"](terminal, identity)
        raise AssertionError("Account switch was not detected")
    except RuntimeError:
        pass
print("PASS local MT5 snapshots, redaction, refresh and account changes")

candles = runpy.run_path("public/nomi_candles.py")
def bars(symbol, frame, offset, count):
    assert symbol.endswith(".m") and offset == 1 and count == 41
    return [{"time": 1600000000+n*frame,"close":100+n} for n in range(count)]
feed = NS(TIMEFRAME_H1=3600,TIMEFRAME_H4=14400,TIMEFRAME_D1=86400,copy_rates_from_pos=bars)
snapshot=candles["collect"](feed,".m")
assert len(snapshot["series"])==33 and snapshot["series"][0]["bars"][-1][1]==140
assert set(snapshot)=={"format","captured","series"}
print("PASS candle export, broker suffix, closed bars and output shape")

validation = runpy.run_path("public/nomi_validation.py")
def hourly(symbol, frame, offset, count):
    assert (symbol,frame,offset,count)==("XAUUSD.m",3600,1,25000)
    return [{"time":3600*i,"close":i} for i in (10,11)]
hourfeed = NS(TIMEFRAME_H1=3600,copy_rates_from_pos=hourly)
assert validation["collect"](hourfeed,"XAUUSD",".m",120)=={
    "format":"nomi-hourly-v1","symbol":"XAUUSD","closes":[[32400000,10],[36000000,11]]}
print("PASS private validation export, offset and UTC close timestamps")
