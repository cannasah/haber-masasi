"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { LIVE, clamp, embedSrc, isYt, openUrl, sendYt } from "@/lib/live";

/** Tek yayın ekranı: video, ses ve güç düğmeleri video alanının DIŞINDADIR. */
function Tile({ i, s, streams, onPick, origin }) {
  const frame = useRef(null);
  const [muted, setMuted] = useState(true); // tarayıcılar sesli otomatik oynatmaya izin vermez: sessiz başlar
  const [vol, setVol] = useState(100);
  const [off, setOff] = useState(false);
  const yt = isYt(s);

  useEffect(() => {
    setMuted(true);
    setVol(100);
    setOff(false);
  }, [s?.id]);

  const toggleMute = () => {
    if (muted) {
      sendYt(frame.current, "unMute");
      sendYt(frame.current, "setVolume", [vol || 100]);
      if (!vol) setVol(100);
    } else sendYt(frame.current, "mute");
    setMuted(!muted);
  };
  const changeVol = (v) => {
    setVol(v);
    sendYt(frame.current, "setVolume", [v]);
    if (v > 0 && muted) {
      sendYt(frame.current, "unMute");
      setMuted(false);
    } else if (v === 0 && !muted) {
      sendYt(frame.current, "mute");
      setMuted(true);
    }
  };

  return (
    <div className="tile">
      <select aria-label={`Ekran ${i + 1} yayını`} value={s ? s.id : ""} onChange={(e) => onPick(i, e.target.value)}>
        <option value="">— yayın seç —</option>
        {streams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      <div className="tile-view">
        {s && !off ? (
          <iframe
            ref={frame}
            key={s.id + ":" + i}
            src={embedSrc(s, origin)}
            title={s.name}
            loading="lazy"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => sendYt(frame.current, "mute")}
          />
        ) : (
          <div className="tile-empty">
            <Icon name={s ? "power" : "tv"} size={26} />
            <span>{s ? "Yayın durduruldu" : "Yayın seç"}</span>
          </div>
        )}
      </div>
      <div className="tile-ctl">
        <button className={"ibtn-s" + (!muted && yt && !off ? " on" : "")} onClick={toggleMute} disabled={!s || off || !yt}
          aria-pressed={!muted} aria-label={muted ? "Sesi aç" : "Sesi kapat"}
          title={yt ? (muted ? "Sesi aç" : "Sesi kapat") : "Bu yayının sesi buradan yönetilemez"}>
          <Icon name={muted ? "volume-x" : "volume-2"} size={18} />
        </button>
        <input className="vol" type="range" min="0" max="100" step="5" value={muted ? 0 : vol} disabled={!s || off || !yt}
          onChange={(e) => changeVol(Number(e.target.value))} aria-label="Ses düzeyi" />
        <button className="ibtn-s" onClick={() => setOff(!off)} disabled={!s} aria-pressed={off}
          aria-label={off ? "Yayını başlat" : "Yayını durdur"} title={off ? "Yayını başlat" : "Yayını durdur (veri ve işlemci tasarrufu)"}>
          <Icon name={off ? "play" : "power"} size={17} />
        </button>
        {s ? (
          <a className="ibtn-s" href={openUrl(s)} target="_blank" rel="noopener noreferrer" aria-label="Yayını yeni sekmede aç" title="Yeni sekmede aç">
            <Icon name="external" size={16} />
          </a>
        ) : <span className="ibtn-s ghost" />}
      </div>
    </div>
  );
}

function Num({ label, value, min, max, step = 1, suffix, placeholder, onCommit }) {
  const [v, setV] = useState(value ?? "");
  useEffect(() => setV(value ?? ""), [value]);
  const commit = () => {
    if (v === "" || Number.isNaN(Number(v))) return setV(value ?? "");
    const n = clamp(Math.round(Number(v)), min, max);
    setV(n);
    if (n !== value) onCommit(n);
  };
  return (
    <label className="num">
      <span>{label}</span>
      <input type="number" inputMode="numeric" min={min} max={max} step={step} value={v} placeholder={placeholder}
        onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
      {suffix && <em>{suffix}</em>}
    </label>
  );
}

/** Haber akışının solundaki canlı yayın alanı: 1-6 ekran, 1-3 sütun, genişlik sürüklenerek ya da rakamla ayarlanır. */
export default function LivePanel({ P, streams, savePrefs, onManage, effectiveWidth }) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const count = clamp(P.liveCount || LIVE.defaultTiles, 1, LIVE.maxTiles);
  const cols = clamp(P.liveCols || LIVE.defaultCols, 1, LIVE.maxCols);
  const slots = Array.from({ length: LIVE.maxTiles }, (_, i) => P.liveSlots?.[i] ?? null);
  const byId = new Map(streams.map((s) => [s.id, s]));
  const pick = (i, v) => {
    const next = [...slots];
    next[i] = v ? Number(v) : null;
    savePrefs({ liveSlots: next });
  };
  return (
    <section className="panel live" aria-label="Canlı yayın">
      <header className="live-toolbar">
        <div className="live-title-row">
          <h2 className="panel-h">Canlı yayın</h2>
          <div className="live-actions">
            <button className="mini live-manage" onClick={onManage}><Icon name="plus" size={14} /> Yayınlar</button>
            <button className="ibtn-s" onClick={() => savePrefs({ showLive: false })} aria-label="Canlı yayın panelini kapat" title="Paneli kapat"><Icon name="x" size={16} /></button>
          </div>
        </div>
        <div className="live-settings" role="group" aria-label="Canlı yayın ekran ve genişlik ayarları">
          <Num label="Ekran" value={count} min={1} max={LIVE.maxTiles} onCommit={(n) => savePrefs({ liveCount: n })} />
          <Num label="Sütun" value={cols} min={1} max={LIVE.maxCols} onCommit={(n) => savePrefs({ liveCols: n })} />
          <Num label="Genişlik" value={P.liveWidth || ""} min={LIVE.minW} max={LIVE.maxW} step={10} suffix="px"
            placeholder={effectiveWidth ? String(effectiveWidth) : "otomatik"} onCommit={(n) => savePrefs({ liveWidth: n })} />
          <button className="mini live-reset" onClick={() => savePrefs({ liveWidth: 0, liveCols: LIVE.defaultCols, liveCount: LIVE.defaultTiles })} title="Boyutları varsayılana döndür">Sıfırla</button>
        </div>
      </header>
      {streams.length === 0 && (
        <p className="muted small">Henüz yayın yok. «Yayınlar» düğmesinden bir YouTube canlı yayın linki ya da kanal adresi ekle.</p>
      )}
      <div className="tiles" style={{ "--cols": cols }}>
        {Array.from({ length: count }).map((_, i) => (
          <Tile key={i} i={i} s={byId.get(slots[i])} streams={streams} onPick={pick} origin={origin} />
        ))}
      </div>
      <p className="muted small">Genişliği panelin sağ kenarındaki çubuğu sürükleyerek de değiştirebilirsin. Yayınlar sessiz başlar; ses düğmesi videonun altındadır.</p>
      <style jsx global>{`
        .panel.live .live-toolbar { gap: 10px; }
        .panel.live .live-title-row { min-height: 34px; }
        .panel.live .live-title-row .panel-h { font-size: 16px; letter-spacing: -.01em; }
        .panel.live .live-actions { gap: 6px; }
        .panel.live .live-actions .live-manage { min-height: 34px; padding-inline: 11px; }
        .panel.live .live-settings {
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 7px;
          border: 1px solid var(--line);
          border-radius: 10px;
          background: var(--surface);
        }
        .panel.live .live-settings .num {
          display: grid;
          grid-template-columns: auto 58px;
          align-items: center;
          gap: 8px;
          min-height: 32px;
          padding: 0 7px;
          border-right: 1px solid var(--line);
          color: var(--muted);
          font-size: 12px;
          font-weight: 650;
        }
        .panel.live .live-settings .num:last-of-type { border-right: 0; }
        .panel.live .live-settings .num input {
          width: 58px;
          min-height: 30px;
          border: 1px solid var(--line-strong);
          border-radius: 7px;
          background: var(--paper);
          color: var(--ink);
          text-align: center;
          font-size: 13px;
          font-weight: 650;
        }
        .panel.live .live-settings .num em { right: 7px; bottom: 7px; font-size: 10px; }
        .panel.live .live-settings .num:has(em) { grid-template-columns: auto 76px; }
        .panel.live .live-settings .num:has(em) input { width: 76px; padding-right: 22px; }
        .panel.live .live-settings .live-reset { min-height: 30px; margin-left: auto; }
        @media (max-width: 700px) {
          .panel.live .live-settings { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
          .panel.live .live-settings .num,
          .panel.live .live-settings .num:last-of-type {
            grid-template-columns: minmax(0, 1fr) 64px;
            border-right: 0;
            padding: 2px 4px;
          }
          .panel.live .live-settings .num input,
          .panel.live .live-settings .num:has(em) input { width: 100%; }
          .panel.live .live-settings .live-reset { margin-left: 0; }
        }
      `}</style>
    </section>
  );
}
