# Nomi Data Bridge

## Connect from Windows

1. Confirm your data agreement allows private cloud storage. Open your intended MT5 terminal, sign in there and make the instruments available in Market Watch. Use one terminal and one consistent price source.
2. On the desktop visit https://nomi-pied.vercel.app/admin/bridge as a Nomi administrator. Download the Python connector. Open PowerShell in its folder with 64-bit Python installed.
3. Run `py -m pip install MetaTrader5 pywin32`. Generate a one-time pairing code on the dashboard, then run the command below. Enter the code only at the hidden terminal prompt within ten minutes. The default command collects XAUUSD.

```powershell
py nomi_bridge.py --pair
```

For multiple instruments use this command instead. Replace the broker names on the right with exact Market Watch names.

```powershell
py nomi_bridge.py --pair --symbols "XAUUSD=GOLD,EURUSD=EURUSD.m,GBPUSD,USDJPY,XAGUSD,BTCUSD,USOIL"
```

Use UTC timestamps. If the broker stamps every bar and tick with a constant two-hour positive offset, append `--offset-minutes 120`. Do not use this adjustment for a feed that changes offset across its historical range. Verify the time of a recent quote and a completed bar manually before relying on the studies.

4. Confirm the dashboard shows a heartbeat, the correct instrument, matching bid/ask and the latest closed bars. During a closed market quotes may be stale. Wait for backfill before evaluating results.
5. Stop with Ctrl+C. Restart with `py nomi_bridge.py` under the same Windows user. Keep the terminal, computer and script running. A Windows reboot requires restarting the connector.

## Scope and recovery

The connector sends outbound HTTPS requests and never submits orders. Its random device credential and symbol settings are protected by Windows DPAPI in `%LOCALAPPDATA%\Nomi\device.bin`. No MT5 credentials, account balances, trades or positions are sent. One active desktop per admin. Never share the pairing code or device file. Disconnect and confirm deletion in Nomi before switching brokers or replacing a device. This permanently removes the owner's bridge data and invalidates the device.

Quotes include timestamp, bid and ask. Spread is calculated on screen. The nominal 5-second quote packet doubles as a heartbeat. Closed OHLC and tick volume are checked each minute for M15, H1, H4, D1 and W1. Up to 5,000 bars per instrument and interval are retained, subject to MT5 availability and chart history limits. Network retries back off to 60 seconds. Resume uses per-series timestamps. A daily re-read repairs gaps within retained history while the script runs. Data beyond the retained range cannot be recovered here.

The admin dashboard polls health every 10 seconds while visible. Technical studies are recomputed on request, normally each minute. After 30 seconds without a heartbeat the bridge is marked offline. Quotes at least 60 seconds old suppress timing estimates. The experimental model uses matched historical direction and setup, then chronological non-overlapping validation with the existing calibration gates. This is a historical simulation with no transaction costs. It is separate from the recorded public bias. The paired owner can also validate hourly public calls in Intelligence → Premium using their own H1 closes. Local file imports remain available. Shared bias capture gaps still limit the fundamental sample.

The Supabase tables and packet format use canonical symbols, UTC timestamps and standard OHLCV. Only the MT5 adapter is implemented. There is no Deriv connection or public price redistribution.
