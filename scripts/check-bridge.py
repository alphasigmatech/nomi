import runpy
from types import SimpleNamespace as NS
from unittest.mock import patch

app=runpy.run_path("public/nomi_bridge.py")
bars=[dict(time=i*900,open=10,high=11,low=8,close=9,tick_volume=2) for i in range(1,1004)]
def rates(name,frame,start,count):
    assert name=="GOLD.m" and start==1
    return bars[-count:] if frame==900 else None

mt=NS(terminal_info=lambda:NS(connected=True),symbol_select=lambda *a:True,
      symbol_info_tick=lambda name:NS(time=900*1004,bid=9.2,ask=9.3),
      copy_rates_from_pos=rates, **{"TIMEFRAME_"+n:p for p,n in app["FRAMES"].items()})
mapping={"XAUUSD":"GOLD.m"}
def test(marks):
    packets=[]
    def post(packet):
        packets.append(packet)
        return marks
    with patch("time.sleep",side_effect=StopIteration):
        try:
            app["sync"](mt,mapping,0,post,clock=lambda:900*1004)
        except StopIteration: pass
    return packets
p=test({})
assert p[1]=={"kind":"heartbeat","connected":True,"quotes":{"XAUUSD":[903600,9.2,9.3]}}
assert [len(x["bars"]) for x in p[2:]]==[500,500,3]
assert p[-1]["bars"][-1]==[902700,10.,11.,8.,9.,2]
assert len(test({"XAUUSD:900":902700}))==2
assert len(test({"XAUUSD:900":900*1000})[2]["bars"])==3
assert app["candles"](mt,"GOLD.m",900,0,902700,902701)==[]
assert app["quotes"](mt,mapping,7200,903600)["XAUUSD"][0]==896400
print("PASS simulated MT5, closed OHLCV, mapping, quote timing, backfill batches and resume")
