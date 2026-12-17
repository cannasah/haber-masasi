"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

let twPromise = null;
function loadTwitter() {
  if (typeof window === "undefined") return Promise.reject(new Error("tarayıcı yok"));
  if (window.twttr?.widgets) return Promise.resolve(window.twttr);
  if (!twPromise) {
    twPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://platform.twitter.com/widgets.js";
      s.async = true;
      s.onload = () => (window.twttr?.ready ? window.twttr.ready((tw) => resolve(tw)) : resolve(window.twttr));
      s.onerror = () => {
        twPromise = null;
        reject(new Error("widgets.js yüklenemedi"));
      };
      document.head.appendChild(s);
    });
  }
  return twPromise;
}

/** Haber akışının sağındaki X paneli. X, kendi sitesinin sayfa içine gömülmesine izin vermez;
 *  bu yüzden resmi "gömülü zaman akışı" gösterilir, telefon görünümü ayrı pencerede açılır. */
export default function XPanel({ handles, account, onAccount, theme, onClose }) {
  const box = useRef(null);
  const [state, setState] = useState("idle");
  const [free, setFree] = useState("");
  const current = account || handles[0] || "";

  useEffect(() => {
    if (!current || !box.current) return;
    let dead = false;
    setState("loading");
    box.current.innerHTML = "";
    const timer = setTimeout(() => !dead && setState((s) => (s === "loading" ? "slow" : s)), 12000);
    loadTwitter()
      .then((tw) =>
        tw.widgets.createTimeline({ sourceType: "profile", screenName: current }, box.current, {
          height: 640, theme: theme === "dark" ? "dark" : "light", chrome: "noheader nofooter transparent", dnt: true, lang: "tr",
        })
      )
      .then((el) => !dead && setState(el ? "ok" : "fail"))
      .catch(() => !dead && setState("fail"));
    return () => {
      dead = true;
      clearTimeout(timer);
    };
  }, [current, theme]);

  const popup = () => {
    const w = 430, h = Math.min(900, window.screen.availHeight - 80);
    window.open(`https://x.com/${current}`, "x-mobil", `popup=yes,width=${w},height=${h},left=${Math.max(0, window.screenX + window.outerWidth - w - 24)},top=40`);
  };
  const go = (e) => {
    e.preventDefault();
    const h = free.replace(/^@/, "").replace(/[^A-Za-z0-9_]/g, "").slice(0, 15);
    if (h) {
      onAccount(h);
      setFree("");
    }
  };
  const options = [...new Set([...(current && !handles.includes(current) ? [current] : []), ...handles])];

  return (
    <section className="panel xpanel" aria-label="X">
      <div className="rail-h">
        <h2 className="panel-h"><Icon name="xlogo" size={16} /> X hesapları</h2>
        <button className="ibtn-s" onClick={onClose} aria-label="X panelini kapat"><Icon name="x" size={16} /></button>
      </div>
      <div className="x-bar">
        {options.length > 0 && (
          <select aria-label="X hesabı" value={current} onChange={(e) => onAccount(e.target.value)}>
            {options.map((h) => <option key={h} value={h}>@{h}</option>)}
          </select>
        )}
        <form onSubmit={go} className="x-go">
          <input value={free} onChange={(e) => setFree(e.target.value)} placeholder="@hesap yaz" aria-label="Başka bir X hesabı aç" />
          <button className="btn" type="submit">Aç</button>
        </form>
      </div>
      {current ? (
        <>
          <div className="x-acts">
            <button className="mini" onClick={popup}><Icon name="external" size={14} /> Telefon penceresinde aç</button>
            <a className="mini" href={`https://x.com/${current}`} target="_blank" rel="noopener noreferrer"><Icon name="xlogo" size={13} /> X'te aç</a>
          </div>
          <div className="x-box" ref={box} />
          {state === "loading" && <p className="muted small">X zaman akışı yükleniyor…</p>}
          {(state === "fail" || state === "slow") && (
            <p className="muted small">
              Zaman akışı görünmedi. Reklam engelleyici açıksa kapat ya da X'e giriş yapmış olman gerekebilir. «Telefon penceresinde aç» her durumda çalışır.
            </p>
          )}
        </>
      ) : (
        <p className="muted small">Bir hesap adı yaz. Kaynaklara eklediğin X hesapları burada listelenir.</p>
      )}
    </section>
  );
}
