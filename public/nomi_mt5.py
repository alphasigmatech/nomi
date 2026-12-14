"""Read-only MT5 snapshot exporter. Run locally in an empty private folder.
Requires Python 3.10+ and MetaTrader5. Never send the JSON file to anyone.
"""
import argparse
import json
import os
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path


def snapshot(mt5, identity):
    terminal = mt5.terminal_info()
    account = mt5.account_info()
    if not terminal or not terminal.connected or not account:
        raise RuntimeError("Reconnect your desktop terminal.")
    if (account.login, account.server) != identity:
        raise RuntimeError("Active account changed. Restart the exporter.")
    positions = mt5.positions_get()
    check = mt5.account_info()
    if positions is None or not check or (check.login, check.server) != identity:
        raise RuntimeError("Account or positions unavailable. Check your terminal.")
    sides = {mt5.POSITION_TYPE_BUY: "Long", mt5.POSITION_TYPE_SELL: "Short"}
    return {
        "format": "nomi-mt5-v1",
        "captured": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "currency": account.currency,
        "balance": account.balance,
        "equity": account.equity,
        "freeMargin": account.margin_free,
        "profit": account.profit,
        "positions": [
            {"symbol": p.symbol, "side": sides[p.type], "lots": p.volume,
             "entry": p.price_open, "current": p.price_current, "profit": p.profit}
            for p in positions
        ],
    }


def write_snapshot(data, path):
    payload = json.dumps(data, allow_nan=False)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        temp = Path(f.name)
    try:
        temp.write_text(payload, encoding="utf-8")
        os.replace(temp, path)
    finally:
        temp.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--watch", action="store_true", help="Refresh every ten seconds")
    args = parser.parse_args()
    import MetaTrader5 as mt5
    if not mt5.initialize():
        raise RuntimeError("Open your MT5 terminal and sign in locally first.")
    try:
        account = mt5.account_info()
        if not account:
            raise RuntimeError("No account available.")
        identity = account.login, account.server
        path = Path.cwd() / "nomi-mt5.json"
        if path.exists() or path.is_symlink():
            raise RuntimeError("Use an empty directory or move your previous nomi-mt5.json first.")
        while True:
            write_snapshot(snapshot(mt5, identity), path)
            print("Updated nomi-mt5.json locally.", flush=True)
            if not args.watch:
                break
            time.sleep(10)
    finally:
        mt5.shutdown()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("Stopped. Delete the local JSON file when finished.")
    except RuntimeError as exc:
        raise SystemExit(str(exc))
