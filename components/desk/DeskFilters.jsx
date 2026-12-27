"use client";

import { useCallback, useEffect, useRef } from "react";
import Icon from "../Icon";
import { CATEGORIES } from "@/lib/constants";
import { shiftDate } from "@/lib/format";

export default function DeskFilters({ P, savePrefs, setDlg, cat, setCat, onlySource, clearSource, all, xTotal, byCat, date, setDate, today, fromTime, setFromTime, toTime, setToTime, posted, setPosted, allN, allPosted, q, setQ, group, setGroup, countryList, country, setCountry, byCountry, topicOrder, byTopic, topicTotal, onlyAl, setOnlyAl, topic, setTopic, TOPIC_NAME, COUNTRY_NAME, toggleIn }) {
  const filtersRef = useRef(null);
  const closeFilters = useCallback(() => {
    if (filtersRef.current) filtersRef.current.open = false;
  }, []);
  useEffect(() => {
    // details is native: read its open state directly, including an immediate Escape.
    const onPointer = (event) => {
      const details = filtersRef.current;
      if (details?.open && !details.contains(event.target)) closeFilters();
    };
    const onKey = (event) => {
      if (event.key !== "Escape" || !filtersRef.current?.open) return;
      event.preventDefault();
      closeFilters();
      filtersRef.current.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [closeFilters]);
  const activeFilterCount = Number(Boolean(fromTime || toTime)) + Number(Boolean(country)) + Number(Boolean(topic || onlyAl));
  return (
          <div className="chrome">
            <div className="controls">
              <div className="tabs" role="group" aria-label="Haber kategorisi">
                {[{ id: "", label: "Tümü" }, ...CATEGORIES, { id: "x", label: "X" }].map((c) => (
                  <button key={c.id} aria-pressed={cat === c.id} className={"tab" + (cat === c.id ? " on" : "")} onClick={() => { setCat(c.id); if (onlySource) clearSource(); }}>
                    {c.id === "x" && <Icon name="xlogo" size={13} />}
                    {c.label} <b>{c.id === "" ? all : c.id === "x" ? xTotal : byCat[c.id] || 0}</b>
                  </button>
                ))}
              </div>

              <div className="datenav" role="group" aria-label="Gün seçimi">
                <button className="btn icon" onClick={() => setDate(shiftDate(date || today, -1))} aria-label="Önceki gün"><Icon name="left" /></button>
                <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Tarih seç" />
                <button className="btn icon" onClick={() => setDate(shiftDate(date || today, 1))} disabled={date && date >= today} aria-label="Sonraki gün"><Icon name="right" /></button>
                <button className={"btn" + (date === today ? " on" : "")} onClick={() => setDate(today)}>Bugün</button>
                <button className={"btn" + (!date ? " on" : "")} onClick={() => setDate(date ? "" : today)}>Tüm günler</button>
              </div>

              <div className="seg" role="group" aria-label="Yayın durumu">
                {[["all", "Tümü", allN], ["no", "Bekleyen", allN - allPosted], ["yes", "Yayında", allPosted]].map(([v, l, n]) => (
                  <button key={v} aria-pressed={posted === v} className={posted === v ? "on" : ""} onClick={() => setPosted(v)}>
                    {l} <b>{n}</b>
                  </button>
                ))}
              </div>

                          <details className="filter-disclosure" ref={filtersRef}>
                            <summary><Icon name="sliders" size={16} /> Diğer filtreler{activeFilterCount > 0 && <b className="filter-count" aria-label={activeFilterCount + " etkin filtre"}>{activeFilterCount}</b>}</summary>
                            <div className="filter-disclosure-body">
                              <div className="time-range" role="group" aria-label="Saat aralığı">
                                <span className="chips-l">Saat aralığı</span>
                                <label>Başlangıç <input type="time" value={fromTime} onChange={(e) => setFromTime(e.target.value)} /></label>
                                <label>Bitiş <input type="time" value={toTime} onChange={(e) => setToTime(e.target.value)} /></label>
                                {(fromTime || toTime) && <button className="btn" onClick={() => { setFromTime(""); setToTime(""); }}>Saat filtresini temizle</button>}
                              </div>
                              {countryList.length > 1 && (
                            <div className="chips" role="group" aria-label="Kaynağın ülkesi">
                              <span className="chips-l">Ülke</span>
                              {[null, ...countryList].map((id) => {
                                const on = id ? country === id : !country;
                                const n = id ? byCountry[id] : Object.values(byCountry).reduce((a, b) => a + b, 0);
                                return (
                                  <button key={id || "all"} className={"chip" + (on ? " on" : "")} aria-pressed={on} onClick={() => setCountry(id || "")}>
                                    {id ? COUNTRY_NAME[id] || id : "Tüm ülkeler"} <b>{n}</b>
                                  </button>
                                );
                              })}
                            </div>
                          )}
              
                          <div className="chips" role="group" aria-label="Konu">
                            <span className="chips-l">Konu</span>
                            {[{ id: "", label: "Tüm konular" }, ...topicOrder].map((t) => {
                              const n = t.id ? byTopic[t.id] || 0 : topicTotal;
                              const on = !onlyAl && topic === t.id;
                              const isFav = P.favTopics.includes(t.id);
                              return (
                                <span key={t.id} className="chip-wrap">
                                  <button className={"chip" + (on ? " on" : "") + (n === 0 && t.id ? " zero" : "")} aria-pressed={on}
                                    onClick={() => { setTopic(t.id); setOnlyAl(false); }}>
                                    {isFav && <Icon name="star" size={13} fill="currentColor" className="chip-fav" />}
                                    {t.label} <b>{n}</b>
                                  </button>
                                  {on && t.id && (
                                    <button className={"chip-star" + (isFav ? " on" : "")} aria-pressed={isFav}
                                      aria-label={t.label + (isFav ? " konusunu favoriden çıkar" : " konusunu favorile")}
                                      title={isFav ? "Favoriden çıkar" : "Favorile (listede öne çıkar)"}
                                      onClick={() => savePrefs({ favTopics: toggleIn(P.favTopics, t.id) })}>
                                      <Icon name="star" size={15} fill={isFav ? "currentColor" : "none"} />
                                    </button>
                                  )}
                                </span>
                              );
                            })}
                            <button className="chip add" onClick={() => { closeFilters(); setDlg("topics"); }} title="Kendi konunu ekle">
                              <Icon name="plus" size={14} /> Konu ekle
                            </button>
                            <button className={"chip alert" + (onlyAl ? " on" : "")} aria-pressed={onlyAl} onClick={() => setOnlyAl(!onlyAl)}>
                              <Icon name="bell" size={14} /> Uyarılı
                            </button>
                          </div>
                            </div>
                          </details>

              <div className="srcbtn">
                <button className={"btn" + (P.sources.length ? " on" : "")} onClick={() => setDlg("picker")}>
                  <Icon name="list" size={16} /> {P.sources.length ? `${P.sources.length} kaynak seçili` : "Tüm kaynaklar"}
                </button>
                {P.sources.length > 0 && (
                  <button className="btn icon" onClick={() => savePrefs({ sources: [] })} aria-label="Kaynak seçimini temizle" title="Seçimi temizle">
                    <Icon name="x" size={16} />
                  </button>
                )}
              </div>

              <label className="search">
                <Icon name="search" size={16} />
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Haberlerde ara" aria-label="Haberlerde ara" />
              </label>
              <label className="switch">
                <input type="checkbox" checked={group} onChange={(e) => setGroup(e.target.checked)} />
                <span>Benzerleri grupla</span>
              </label>
            </div>

          </div>
  );
}
