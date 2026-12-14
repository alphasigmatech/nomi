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
