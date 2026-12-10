"use client";
import { useEffect, useState } from "react";
const cities = [
  {
    name: "Kuala Lumpur",
    zone: "Asia/Kuala_Lumpur",
    offset: "UTC+8",
    country: "Malaysia",
  },
  {
    name: "New York",
    zone: "America/New_York",
    offset: "UTC−5 / −4",
    country: "United States",
  },
  {
    name: "London",
    zone: "Europe/London",
    offset: "UTC+0 / +1",
    country: "United Kingdom",
  },
];
export function WorldClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);
  return (
    <section className="panel">
      <h2>
        WORLD CLOCK <span className="hint">UTC OFFSETS</span>
      </h2>
      {cities.map((city) => (
        <div key={city.zone} className="clock">
          <div>
            {city.name} <span>{city.offset}</span>
          </div>
          <strong data-zone={city.zone}>
            {now
              ? new Intl.DateTimeFormat("en-GB", {
                  timeZone: city.zone,
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                  hour12: false,
                }).format(now)
              : "--:--:--"}
          </strong>
          <small>{city.country}</small>
        </div>
      ))}
      <div className="panel-foot">
        Current local times. Market data is supplied in TradingView embeds.
      </div>
    </section>
  );
}
