"use client";
import { memo, useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { ago, fmtDay, fmtTime } from "@/lib/format";

const safe = (u) => (/^https?:\/\//i.test(u || "") ? u : "");

function CopyBtn({ label, text, icon = "copy" }) {
  const [ok, setOk] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      className={"mini" + (ok ? " ok" : "")}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          window.prompt("Kopyala:", text);
          return;
        }
        setOk(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setOk(false), 1300);
      }}
    >
      <Icon name={ok ? "check" : icon} size={14} />
      {ok ? "Kopyalandı" : label}
    </button>
  );
}

export function Stamp({ on, at, just, onToggle }) {
  return (
    <div className="stamp-wrap">
      <button
        className={"stamp" + (on ? " on" : "") + (just ? " just" : "")}
        aria-pressed={on}
        aria-label={on ? "Yayınlandı işaretini kaldır" : "Yayınlandı olarak işaretle"}
        title={on ? "Yayınlandı · kaldırmak için tıkla" : "Yayınlandı olarak işaretle"}
        onClick={onToggle}
      >
        <Icon name="check" size={22} strokeWidth={3} />
      </button>
      {on && at ? <span className="stamp-at">{fmtTime(at)}</span> : null}
    </div>
  );
}

function CardView({ it, handlers, topicName, catName, countryName, isNew, showDay, just, fav, favNames }) {
  const [open, setOpen] = useState(false);
  const img = safe(it.image);
  const [failedImage, setFailedImage] = useState("");
  const hasImage = Boolean(img && failedImage !== img);
  const posted = Boolean(it.posted_at);
  const cls = ["card", !hasImage && "no-media", posted && "posted", it.alert?.length && "alerted", isNew && "fresh"].filter(Boolean).join(" ");
  return (
    <article className={cls}>
      <div className="c-time">
        <time dateTime={new Date(it.published * 1000).toISOString()}>{fmtTime(it.published)}</time>
        {showDay && <span>{fmtDay(it.published)}</span>}
        <Stamp on={posted} at={it.posted_at} just={just} onToggle={() => handlers.togglePosted(it)} />
      </div>

      <div className="c-body">
        <div className="c-meta">
          <span className={"tag cat-" + it.category}>{catName}</span>
          {countryName ? <span className="tag country">{countryName}</span> : null}
          <span className="tag">{topicName}</span>
          <button className="c-src" onClick={() => handlers.viewSource(it)} title="Bu kaynağın tüm haberlerini göster">{it.source}</button>
          <button
            className={"fav-btn" + (fav ? " on" : "")}
            aria-pressed={fav}
            aria-label={fav ? `${it.source} favori kaynaklardan çıkar` : `${it.source} kaynağını favorile`}
            title={fav ? "Favori kaynak: " + favNames : "Kaynağı favorile"}
            onClick={() => handlers.favSource(it)}
          >
            <Icon name="star" size={16} fill={fav ? "currentColor" : "none"} />
          </button>
          <span className="c-ago">{ago(it.published)}</span>
          {isNew && <span className="tag new">yeni</span>}
          {it.alert?.length ? <span className="tag alert"><Icon name="bell" size={12} /> {it.alert.join(", ")}</span> : null}
        </div>
        <h3 className="c-title">
          {safe(it.link) ? (
            <a href={safe(it.link)} target="_blank" rel="noopener noreferrer">{it.title}</a>
          ) : (
            it.title
          )}
        </h3>
        {it.summary && it.summary !== it.title ? <p className="c-sum">{it.summary}</p> : null}
        <div className="c-acts">
          <CopyBtn label="Başlık" text={it.title} />
          <CopyBtn label="Link" text={it.link || ""} icon="external" />
          {img && <CopyBtn label="Görsel linki" text={img} icon="image" />}
          {safe(it.link) && (
            <a className="mini" href={safe(it.link)} target="_blank" rel="noopener noreferrer">
              <Icon name="external" size={14} /> Haberi aç
            </a>
          )}
          {(it.others?.length > 0) && (
            <button className="mini" aria-expanded={open} onClick={() => setOpen(!open)}>
              <Icon name="layers" size={14} /> +{it.others.length + (it.extra || 0)} kaynak
            </button>
          )}
        </div>
        {open && (
          <ul className="c-others">
            {(it.others || []).map((o) => (
              <li key={o.id}>
                <a href={safe(o.link)} target="_blank" rel="noopener noreferrer">
                  <b>{o.source}</b> · {fmtTime(o.published)} — {o.title}
                </a>
              </li>
            ))}
            {it.extra > 0 && <li className="muted">ve {it.extra} kaynak daha</li>}
          </ul>
        )}
      </div>

      {hasImage ? (
        <button className="c-media" onClick={() => handlers.openImage(it)} aria-label={"Fotoğrafı büyüt: " + it.title}>
          <img src={img} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer"
            onError={() => setFailedImage(img)} />
          <span className="c-zoom"><Icon name="expand" size={16} /></span>
        </button>
      ) : (
        <div className="c-media empty" aria-hidden="true"><Icon name="image" size={22} /></div>
      )}

    </article>
  );
}

export const Card = memo(CardView);
