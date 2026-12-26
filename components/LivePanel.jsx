"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import useDismissible from "./desk/hooks/useDismissible";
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
          origin && <iframe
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

function WidthControl({ value, min, max, onCommit }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = (event) => {
    const next = clamp(Math.round(Number(event.currentTarget.value) || value), min, max);
    setDraft(next);
    if (next !== value) onCommit(next);
  };
  return (
    <label className="live-width-control">
      <span>Panel genişliği</span>
      <input type="range" min={min} max={max} step="10" value={draft}
        onChange={(e) => setDraft(Number(e.target.value))}
        onPointerUp={commit} onKeyUp={commit} onBlur={commit}
        aria-label="Canlı yayın paneli genişliği" />
      <output>{draft}</output>
    </label>
  );
}

/** Haber akışının solundaki canlı yayın alanı: 1-12 ekran, 1-4 sütun, genişlik sürüklenerek ya da rakamla ayarlanır. */
export default function LivePanel({ P, streams, savePrefs, onManage, effectiveWidth, maxWidth = LIVE.maxW }) {
  const [origin, setOrigin] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef(null);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  useDismissible(settingsRef, settingsOpen, closeSettings);
  useEffect(() => setOrigin(window.location.origin), []);
  const count = clamp(P.liveCount || LIVE.defaultTiles, 1, LIVE.maxTiles);
  const cols = clamp(P.liveCols || LIVE.defaultCols, 1, 2);
  const [countDirection, setCountDirection] = useState(count === 1 ? "increase" : "decrease");
  useEffect(() => {
    if (count === 1) setCountDirection("increase");
    else if (count === LIVE.maxTiles) setCountDirection("decrease");
  }, [count]);
  const changeCount = () => savePrefs({
    liveCount: countDirection === "increase" ? Math.min(LIVE.maxTiles, count + 1) : Math.max(1, count - 1),
  });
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
        <div className="live-toolbar-row">
          <div className="live-indicator" aria-label="Canlı yayın aktif">
            <i aria-hidden="true" /><span>Canlı</span>
          </div>
          <div className="live-settings-anchor" ref={settingsRef}>
            <button className={"live-settings-trigger" + (settingsOpen ? " on" : "")} type="button"
              onClick={() => setSettingsOpen((v) => !v)} aria-expanded={settingsOpen}
              aria-label="Canlı yayın düzen ayarları" title="Ekran, sütun ve genişlik ayarları">
              <Icon name="settings" size={18} />
            </button>
            {settingsOpen && (
              <div className="live-settings-popover" role="group" aria-label="Canlı yayın ayarları">
                <div className="live-setting-line">
                  <span>Yayın sayısı</span>
                  <button className="live-count" type="button" onClick={changeCount}
                    aria-label={countDirection === "increase" ? "Yayın sayısını artır" : "Yayın sayısını azalt"}
                    title={countDirection === "increase" ? "Yayın sayısını artır" : "Yayın sayısını azalt"}>
                    <Icon name={countDirection === "increase" ? "chevron-down" : "chevron-up"} size={16} />
                    <output aria-live="polite">{count}</output>
                  </button>
                </div>
                <div className="live-setting-line">
                  <span>Sütun sayısı</span>
                  <div className="live-columns" role="group" aria-label="Yayın sütun sayısı">
                    <button type="button" className={cols === 1 ? "selected" : ""} aria-pressed={cols === 1}
                      onClick={() => savePrefs({ liveCols: 1 })} title="Tek sütun" aria-label="Tek sütun">
                      <Icon name="columns-one" size={18} />
                    </button>
                    <button type="button" className={cols === 2 ? "selected" : ""} aria-pressed={cols === 2}
                      onClick={() => savePrefs({ liveCols: 2 })} title="İki sütun" aria-label="İki sütun">
                      <Icon name="columns-two" size={18} />
                    </button>
                  </div>
                </div>
                <div className="live-setting-width">
                  <WidthControl value={clamp(effectiveWidth || P.liveWidth || 700, LIVE.minW, maxWidth)}
                    min={LIVE.minW} max={maxWidth} onCommit={(n) => savePrefs({ liveWidth: n })} />
                </div>
              </div>
            )}
          </div>
          <button className="live-add" type="button" onClick={onManage} title="Yeni canlı yayın ekle">
            <Icon name="plus" size={16} /><span>Yayın ekle</span>
          </button>
          <button className="ibtn-s live-close" type="button" onClick={() => savePrefs({ showLive: false })}
            aria-label="Canlı yayın panelini kapat" title="Paneli kapat"><Icon name="x" size={16} /></button>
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
      <p className="muted small">Genişliği kaydırıcıdan veya panelin sağ kenarındaki tutamaçtan ayarlayabilirsin. Yayınlar sessiz başlar; ses düğmesi videonun altındadır.</p>

    </section>
  );
}
