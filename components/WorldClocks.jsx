"use client";
import { useEffect, useState } from "react";

const ZONES = [
  { tz: "America/New_York", name: "New York" },
  { tz: "Europe/London", name: "Londra" },
  { tz: "Europe/Berlin", name: "Berlin" },
  { tz: "Europe/Istanbul", name: "İstanbul", home: true },
];

/** Dört şehrin saati; her birinin tarihi ayrı yazılır (saat dilimi farkıyla gün değişebilir). */
export default function WorldClocks() {
  const [t, setT] = useState(null);
  useEffect(() => {
    setT(new Date());
    const id = setInterval(() => setT(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="wclocks" role="group" aria-label="Dünya saatleri">
      {ZONES.map((z) => {
        const f = (o) => (t ? new Intl.DateTimeFormat("tr-TR", { timeZone: z.tz, ...o }).format(t) : "");
        return (
          <div key={z.tz} className={"wc" + (z.home ? " home" : "")}>
            <span className="wc-n">{z.name}</span>
            <span className="wc-t">{t ? f({ hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }) : "--:--:--"}</span>
            <span className="wc-d">{t ? f({ weekday: "short", day: "numeric", month: "short" }) : ""}</span>
          </div>
        );
      })}
    </div>
  );
}
