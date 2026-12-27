"use client";

import Icon from "../Icon";
import { Card } from "../Feed";

export default function NewsFeed({ onlySource, clearSource, q, date, longDate, res, posted, allPosted, stale, load, err, loading, appending, appendError, emptyHint, handlers, favSet, TOPIC_NAME, CAT_NAME, COUNTRY_NAME, baseline, justId, setLb }) {
  return (
    <>
          {onlySource && (
            <div className="src-pill" role="status">
              <Icon name="rss" size={16} />
              <span><b>{onlySource.name}</b> kaynağının tüm haberleri</span>
              <button className="btn" onClick={clearSource}><Icon name="x" size={15} /> Tüm kaynaklara dön</button>
            </div>
          )}
          <div className="day-h">
            <h2>{q ? `“${q}” araması` : onlySource ? onlySource.name : date ? longDate(date) : "Tüm günler"}</h2>
            <span className="day-n">{res.total} haber{posted === "all" && allPosted ? ` · ${allPosted} yayında` : ""}</span>
          </div>

          {stale && (
            <button className="stale-bar" onClick={() => load({ quiet: true })}>
              <Icon name="refresh" size={15} /> Yeni haberler var — listeyi yenile
            </button>
          )}

          {err ? (
            <div className="state err-box" role="alert">
              <Icon name="warn" size={22} />
              <div>
                <strong>Haberler yüklenemedi</strong>
                <p>{err}</p>
                <button className="btn" onClick={() => load()}>Tekrar dene</button>
              </div>
            </div>
          ) : loading && res.items.length === 0 ? (
            <div className="skel" aria-label="Yükleniyor">{[0, 1, 2, 3].map((i) => <div key={i} />)}</div>
          ) : res.items.length === 0 ? (
            <div className="state"><p>{emptyHint}</p></div>
          ) : (
            <>
              {res.items.map((it) => {
                const favNames = [...new Set([it, ...(it.others || [])].filter((x) => favSet.has(x.source_id)).map((x) => x.source))];
                const isFav = favNames.length > 0 || (it.srcIds || []).some((id) => favSet.has(id));
                return (
                  <Card key={it.id} it={it} handlers={handlers}
                    topicName={TOPIC_NAME[it.topic] || it.topic} catName={CAT_NAME[it.category]}
                    countryName={it.country && it.country !== "TR" ? COUNTRY_NAME[it.country] || it.country : ""}
                    isNew={it.fetched > baseline.current} showDay={!date} just={justId === it.id}
                    fav={isFav} favNames={favNames.join(", ")} />
                );
              })}
              {appendError && <p className="err small" role="alert">{appendError}</p>}
              {res.hasMore && (
                <button className="btn more" disabled={appending || loading} aria-busy={appending} onClick={() => load({ append: true })}>
                  {appending ? "Haberler yükleniyor…" : appendError ? "Tekrar dene" : `Daha fazla göster · ${Math.min(50, Math.max(0, res.total - res.items.length))} haber yükle (${Math.max(0, res.total - res.items.length)} kaldı)`}
                </button>
              )}
            </>
          )}
    </>
  );
}
