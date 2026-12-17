"use client";
import Icon from "./Icon";

export function embedSrc(s) {
  const q = "autoplay=1&mute=1&playsinline=1&rel=0";
  if (s.kind === "video") return `https://www.youtube-nocookie.com/embed/${s.ref}?${q}`;
  if (s.kind === "channel") return `https://www.youtube-nocookie.com/embed/live_stream?channel=${s.ref}&${q}`;
  return s.ref;
}
const openUrl = (s) =>
  s.kind === "video" ? `https://www.youtube.com/watch?v=${s.ref}` : s.kind === "channel" ? `https://www.youtube.com/channel/${s.ref}/live` : s.ref;

/** Haber akışının solundaki canlı yayın ekranları (1-4 adet, alt alta). */
export default function LivePanel({ P, streams, savePrefs, onManage }) {
  const count = Math.min(4, Math.max(1, P.liveCount || 2));
  const slots = [0, 1, 2, 3].map((i) => P.liveSlots?.[i] ?? null);
  const byId = new Map(streams.map((s) => [s.id, s]));
  const pick = (i, v) => {
    const next = [...slots];
    next[i] = v ? Number(v) : null;
    savePrefs({ liveSlots: next });
  };
  return (
    <section className="panel live" aria-label="Canlı yayın">
      <div className="rail-h">
        <h2 className="panel-h">Canlı yayın</h2>
        <div className="seg sm" role="radiogroup" aria-label="Ekran sayısı">
          {[1, 2, 3, 4].map((n) => (
            <button key={n} role="radio" aria-checked={count === n} className={count === n ? "on" : ""} onClick={() => savePrefs({ liveCount: n })}>{n}</button>
          ))}
        </div>
        <button className="mini" onClick={onManage}><Icon name="plus" size={14} /> Yayınlar</button>
        <button className="ibtn-s" onClick={() => savePrefs({ showLive: false })} aria-label="Canlı yayın panelini kapat"><Icon name="x" size={16} /></button>
      </div>
      {streams.length === 0 && (
        <p className="muted small">Henüz yayın yok. «Yayınlar» düğmesinden bir YouTube canlı yayın linki ya da kanal adresi ekle.</p>
      )}
      {Array.from({ length: count }).map((_, i) => {
        const s = byId.get(slots[i]);
        return (
          <div className="tile" key={i}>
            <div className="tile-bar">
              <select aria-label={`Ekran ${i + 1} yayını`} value={s ? s.id : ""} onChange={(e) => pick(i, e.target.value)}>
                <option value="">— yayın seç —</option>
                {streams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
              {s && <a className="ibtn-s" href={openUrl(s)} target="_blank" rel="noopener noreferrer" aria-label="Yayını yeni sekmede aç" title="Yeni sekmede aç"><Icon name="external" size={15} /></a>}
            </div>
            <div className="tile-view">
              {s ? (
                <iframe
                  key={s.id + ":" + i}
                  src={embedSrc(s)}
                  title={s.name}
                  loading="lazy"
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              ) : (
                <div className="tile-empty"><Icon name="tv" size={26} /><span>Yayın seç</span></div>
              )}
            </div>
          </div>
        );
      })}
      <p className="muted small">Yayınlar sessiz başlar; sesi oynatıcıdan açabilirsin. Bazı kanallar yayınını sitelere gömmeye izin vermez, o zaman «yeni sekmede aç» düğmesini kullan.</p>
    </section>
  );
}
