"use client";
import { useEffect, useState } from "react";

const cities = [
  { name: "Kuala Lumpur", zone: "Asia/Kuala_Lumpur", region: "asia" },
  { name: "New York", zone: "America/New_York", region: "americas" },
  { name: "London", zone: "Europe/London", region: "europe" },
];

export function WorldClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);
  return (
    <section className="header-clocks" aria-label="World clock">
      {cities.map((city) => {
        const formatter = new Intl.DateTimeFormat("en-GB", {
          timeZone: city.zone,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
          timeZoneName: "shortOffset",
        });
        const parts = now ? formatter.formatToParts(now) : [];
        const offset =
          parts
            .find((part) => part.type === "timeZoneName")
            ?.value.replace("GMT", "UTC") ?? "";
        const time = parts
          .filter((part) =>
            ["hour", "minute", "second", "literal"].includes(part.type),
          )
          .map((part) => part.value)
          .join("")
          .trim();
        const date = now
          ? new Intl.DateTimeFormat("en-GB", {
              timeZone: city.zone,
              day: "2-digit",
              month: "short",
            }).format(now)
          : "";
        return (
          <div
            key={city.zone}
            className={`header-clock clock-${city.region}`}
            title={`${city.name} · ${date} · ${offset}`}
          >
            <div className="header-clock-label">
              <span>{city.name}</span>
              <small>{offset}</small>
            </div>
            <div className="header-clock-value">
              <time data-zone={city.zone} dateTime={now?.toISOString()}>
                {time || "--:--:--"}
              </time>
              <small>{date}</small>
            </div>
          </div>
        );
      })}
    </section>
  );
}
