"""Export hourly MT5 closes for private evaluation. Timestamps must represent UTC."""
import argparse
import json
from pathlib import Path
import time

def collect(mt5, symbol, suffix, offset):
    rows = mt5.copy_rates_from_pos(symbol + suffix, mt5.TIMEFRAME_H1, 1, 25000)
    if rows is None or len(rows) < 2:
        raise ValueError("Load H1 history in Market Watch and check the broker suffix.")
    closes = [[(int(r["time"]) + 3600 - offset * 60) * 1000, float(r["close"])] for r in rows]
    if any(t % 3600000 or t > time.time()*1000 or p <= 0 for t,p in closes):
        raise ValueError("Check broker clock offset and closed H1 history.")
    return dict(format="nomi-hourly-v1", symbol=symbol, closes=closes)

if __name__ == "__main__":
    import MetaTrader5 as mt5
    parser = argparse.ArgumentParser()
    parser.add_argument("symbol", choices="XAUUSD EURUSD GBPUSD USDJPY USOIL BTCUSD XAGUSD".split())
    parser.add_argument("--suffix", default="")
    parser.add_argument("--offset-minutes", type=int, default=0, help="Fixed broker clock offset from UTC. Use only for a constant offset.")
    parser.add_argument("--watch", action="store_true")
    args = parser.parse_args()
    path = Path("nomi-validation-" + args.symbol + ".json")
    if not mt5.initialize():
        raise SystemExit("Open the MT5 terminal first.")
    try:
        while True:
            data = collect(mt5, args.symbol, args.suffix, args.offset_minutes)
            temp = path.with_suffix(".tmp")
            temp.write_text(json.dumps(data,allow_nan=False),encoding="utf-8")
            temp.replace(path)
            print("Saved",path)
            if not args.watch:
                break
            time.sleep(300)
    finally:
        mt5.shutdown()
