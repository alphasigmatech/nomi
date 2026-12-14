"""Export closed MT5 candles locally for personal use in Nomi Intelligence."""
import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

SYMBOLS = ("EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD", "XAUUSD", "BTCUSD", "XAGUSD", "USOIL")


def collect(mt5, suffix=""):
    series = []
    for symbol in SYMBOLS:
        for period, frame in (("1H", mt5.TIMEFRAME_H1), ("4H", mt5.TIMEFRAME_H4), ("1D", mt5.TIMEFRAME_D1)):
            # Index zero is still forming. Only export completed bars.
            rates = mt5.copy_rates_from_pos(symbol + suffix, frame, 1, 41)
            if rates is None or len(rates) != 41:
                print("Missing history:", symbol, period)
                continue
            series.append({
                "symbol": symbol, "period": period,
                "bars": [[int(row["time"]), float(row["close"])] for row in rates],
            })
    if not series:
        raise RuntimeError("Check symbol names and make history available in Market Watch.")
    return {"format": "nomi-candles-v1", "captured": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"), "series": series}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--suffix", default="", help="Optional broker symbol suffix, for example .m")
    args = parser.parse_args()
    import MetaTrader5 as mt5
    if not mt5.initialize():
        raise SystemExit("Open your MT5 terminal first.")
    try:
        terminal = mt5.terminal_info()
        if not terminal or not terminal.connected:
            raise SystemExit("Reconnect MT5 first.")
        data = collect(mt5, args.suffix)
        payload = json.dumps(data, allow_nan=False)
        output = Path("nomi-candles-" + datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S") + ".json")
        with output.open("x", encoding="utf-8") as dest:
            dest.write(payload)
        print("Saved", len(data["series"]), "series to", output)
    finally:
        mt5.shutdown()


if __name__ == "__main__":
    main()
