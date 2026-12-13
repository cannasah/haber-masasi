"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { fmtDay, fmtTime } from "@/lib/format";

export default function Lightbox({ items, index, onIndex, onClose }) {
  const closeRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const it = items[index];

  useEffect(() => {
    setFailed(false);
  }, [index]);

  useEffect(() => {
    const prev = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") onIndex((index - 1 + items.length) % items.length);
      else if (e.key === "ArrowRight") onIndex((index + 1) % items.length);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus?.();
    };
  }, [index, items.length, onClose, onIndex]);

  if (!it) return null;
  return (
    <div className="lb" role="dialog" aria-modal="true" aria-label="Haber fotoğrafı" onClick={onClose}>
      <div className="lb-box" onClick={(e) => e.stopPropagation()}>
        <div className="lb-stage">
          {failed ? (
            <div className="lb-fail">
              <Icon name="warn" size={28} />
              <p>Fotoğraf yüklenemedi. Kaynak site dışarıdan görüntülemeyi engelliyor olabilir.</p>
              <a className="btn" href={it.image} target="_blank" rel="noopener noreferrer">Görseli yeni sekmede aç</a>
            </div>
          ) : (
            <img src={it.image} alt={it.title} referrerPolicy="no-referrer" onError={() => setFailed(true)} />
          )}
        </div>
        <div className="lb-bar">
          <div className="lb-cap">
            <strong>{it.title}</strong>
            <span>{it.source} · {fmtDay(it.published)} {fmtTime(it.published)} · {index + 1}/{items.length}</span>
          </div>
          <div className="lb-btns">
            <button className="btn" onClick={() => onIndex((index - 1 + items.length) % items.length)} aria-label="Önceki fotoğraf"><Icon name="left" /></button>
            <button className="btn" onClick={() => onIndex((index + 1) % items.length)} aria-label="Sonraki fotoğraf"><Icon name="right" /></button>
            <a className="btn" href={it.image} target="_blank" rel="noopener noreferrer"><Icon name="external" size={16} /> Orijinal</a>
            <button className="btn" onClick={() => navigator.clipboard?.writeText(it.image)}><Icon name="copy" size={16} /> Link</button>
            <button className="btn primary" ref={closeRef} onClick={onClose}><Icon name="x" size={16} /> Kapat</button>
          </div>
        </div>
      </div>
    </div>
  );
}
