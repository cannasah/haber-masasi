"use client";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import { fmtTime, nf0, nf2, pct, wmo } from "@/lib/format";

function Delta({ v }) {
  const t = pct(v);
  if (!t) return <span className="delta flat">—</span>;
  const up = v > 0;
  return (
    <span className={"delta " + (v === 0 ? "flat" : up ? "up" : "down")}>
      <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true">
        {v === 0 ? <rect x="1" y="4" width="8" height="2" /> : up ? <path d="M5 1 9.5 9h-9z" /> : <path d="M5 9 .5 1h9z" />}
      </svg>
      <span className="sr">{up ? "yükseliş" : v < 0 ? "düşüş" : ""}</span>
      {t}
    </span>
  );
}

function Row({ label, value, change }) {
  return (
    <li>
      <span className="mk-l">{label}</span>
      <span className="mk-v">{value}</span>
      <Delta v={change} />
    </li>
  );
}

/** Sağ paneldeki piyasa göstergeleri. */
export function MarketsPanel({ m, nowSec, onClose }) {
  if (!m) return <section className="panel"><h2 className="panel-h">Piyasalar<button className="panel-close" onClick={onClose} aria-label="Piyasalar penceresini kapat">×</button></h2><p className="muted small">Piyasa verisi bekleniyor…</p></section>;
  const stale = nowSec - m.updated > 20 * 60;
  return (
    <section className="panel" aria-label="Piyasa göstergeleri">
      <h2 className="panel-h">
        Piyasalar
        <span className={"panel-time" + (stale ? " stale" : "")} title={(m.fiatSource ? "Kur kaynağı: " + m.fiatSource + ". " : "") + "Altın, gümüş ve BIST 100 piyasa kapalıyken son kapanışı gösterir. Gram altın, ons fiyatından hesaplanır."}>
          {stale && <Icon name="warn" size={12} />} {stale ? "güncel değil · " : "güncel · "}{fmtTime(m.updated)}
        </span>
        <button className="panel-close" onClick={onClose} aria-label="Piyasalar penceresini kapat">×</button>
      </h2>
      <ul className="mk-list">
        <Row label="USD / TRY" value={m.usdTry != null ? "₺" + nf2.format(m.usdTry) : "—"} change={m.change?.usdTry} />
        <Row label="EUR / TRY" value={m.eurTry != null ? "₺" + nf2.format(m.eurTry) : "—"} change={m.change?.eurTry} />
        <Row label="Gram altın" value={m.gold?.gramTry != null ? "₺" + nf2.format(m.gold.gramTry) : "—"} change={m.gold?.chg} />
        <Row label="Ons altın" value={m.gold ? "$" + nf2.format(m.gold.ozUsd) : "—"} change={m.gold?.chg} />
        <Row label="Ons gümüş" value={m.silver ? "$" + nf2.format(m.silver.ozUsd) : "—"} change={m.silver?.chg} />
        <Row label="BIST 100" value={m.bist ? nf2.format(m.bist.value) : "—"} change={m.bist?.chg} />
        <Row label="BTC / USD" value={m.btcUsd != null ? "$" + nf0.format(m.btcUsd) : "—"} change={m.change?.btcUsd} />
        <Row label="BTC / TRY" value={m.btcTry != null ? "₺" + nf0.format(m.btcTry) : "—"} change={m.change?.btcTry} />
      </ul>
    </section>
  );
}

const ZONES = [
  { tz: "Europe/Istanbul", name: "İstanbul", home: true },
  { tz: "America/New_York", name: "New York" },
  { tz: "Europe/London", name: "Londra" },
  { tz: "Europe/Berlin", name: "Berlin" },
];

// Intl biçimleyicilerini her saniye tekrar kurma.
const CLOCK_FORMATS = new Map(ZONES.map((z) => [z.tz, {
  day: new Intl.DateTimeFormat("tr-TR", { timeZone: z.tz, weekday: "long", day: "numeric", month: "long" }),
  time: new Intl.DateTimeFormat("tr-TR", { timeZone: z.tz, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }),
}]));

/** Dört şehrin saati; her birinin tarihi ayrı yazılır (saat dilimi farkıyla gün değişebilir). */
export function ClocksPanel({ onClose }) {
  const [t, setT] = useState(null);
  useEffect(() => {
    const tick = () => { if (!document.hidden) setT(new Date()); };
    tick();
    const id = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return (
    <section className="panel" aria-label="Dünya saatleri">
      <h2 className="panel-h">Dünya saatleri<button className="panel-close" onClick={onClose} aria-label="Dünya saatleri penceresini kapat">×</button></h2>
      <ul className="clk-list">
        {ZONES.map((z) => {
          const f = CLOCK_FORMATS.get(z.tz);
          return (
            <li key={z.tz} className={z.home ? "home" : ""}>
              <span className="clk-n">{z.name}<small>{t ? f.day.format(t) : ""}</small></span>
              <span className="clk-t">{t ? f.time.format(t) : "--:--:--"}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function WeatherPanel({ w, favCity, onFavCity, onClose }) {
  if (!w?.cities?.length) return <section className="panel"><h2 className="panel-h">Hava durumu<button className="panel-close" onClick={onClose} aria-label="Hava durumu penceresini kapat">×</button></h2><p className="muted small">Veri bekleniyor…</p></section>;
  const main = w.cities.find((c) => c.name === favCity) || w.cities[0];
  const rest = w.cities.filter((c) => c !== main);
  const cur = wmo(main.code, main.isDay);
  return (
    <section className="panel" aria-label="Hava durumu">
      <h2 className="panel-h">Hava durumu <span className="panel-time">{fmtTime(w.updated)}</span><button className="panel-close" onClick={onClose} aria-label="Hava durumu penceresini kapat">×</button></h2>
      <div className="wx-main">
        <Icon name={cur.icon} size={44} strokeWidth={1.6} className="wx-ic" />
        <div>
          <div className="wx-city">
            {main.name}
            <button className={"fav-btn" + (favCity === main.name ? " on" : "")} aria-pressed={favCity === main.name}
              aria-label={main.name + " şehrini favori yap"} title="Favori şehir" onClick={() => onFavCity(favCity === main.name ? "" : main.name)}>
              <Icon name="star" size={15} fill={favCity === main.name ? "currentColor" : "none"} />
            </button>
          </div>
          <div className="wx-temp">{Math.round(main.temp)}°</div>
          <div className="wx-label">{cur.label}</div>
        </div>
      </div>
      <dl className="wx-facts">
        <div><dt><Icon name="drop" size={13} /> Nem</dt><dd>%{Math.round(main.humidity)}</dd></div>
        <div><dt><Icon name="wind" size={13} /> Rüzgâr</dt><dd>{Math.round(main.wind)} km/s</dd></div>
        <div><dt>Hissedilen</dt><dd>{Math.round(main.feels)}°</dd></div>
      </dl>
      <ul className="wx-days">
        {main.daily.slice(0, 4).map((d, i) => {
          const dw = wmo(d.code, true);
          const wd = i === 0 ? "Bugün" : new Intl.DateTimeFormat("tr-TR", { weekday: "short", timeZone: "UTC" }).format(new Date(d.date + "T12:00:00Z"));
          return (
            <li key={d.date} title={dw.label}>
              <span className="wx-d">{wd}</span>
              <Icon name={dw.icon} size={18} />
              <span className="wx-hl">{Math.round(d.max)}° <i>{Math.round(d.min)}°</i></span>
              {d.pop != null && d.pop >= 30 && <span className="wx-pop">%{d.pop}</span>}
            </li>
          );
        })}
      </ul>
      {[["TR", "Türkiye"], ["XX", "Yurt dışı"]].map(([grp, title]) => {
        const list = rest.filter((c) => (grp === "TR" ? c.country === "TR" || !c.country : c.country && c.country !== "TR"));
        if (!list.length) return null;
        return (
          <div key={grp} className="wx-grp">
            <h3 className="wx-gh">{title}</h3>
            <ul className="wx-cities">
              {list.map((c) => {
                const cw = wmo(c.code, c.isDay);
                const today = c.daily[0];
                return (
                  <li key={c.name}>
                    <span className="wx-n">
                      <button className="fav-btn" aria-pressed="false" aria-label={c.name + " şehrini favori yap"} title="Favori şehir yap" onClick={() => onFavCity(c.name)}>
                        <Icon name="star" size={14} />
                      </button>
                      {c.name}
                    </span>
                    <Icon name={cw.icon} size={16} />
                    <span className="wx-t">{Math.round(c.temp)}°</span>
                    <span className="wx-hl2">{today ? `${Math.round(today.max)}° / ${Math.round(today.min)}°` : ""}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
