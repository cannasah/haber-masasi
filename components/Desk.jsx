"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";
import BrandMark from "./BrandMark";
import WorldClocks from "./WorldClocks";
import LivePanel from "./LivePanel";
import XPanel from "./XPanel";
import { Markets, WeatherPanel } from "./Widgets";
import { Card } from "./Feed";
import Lightbox from "./Lightbox";
import { SourcesDialog, AlertsDialog, SourcePicker, TopicsDialog, StreamsDialog } from "./Dialogs";
import { CATEGORIES, COUNTRIES, TOPICS } from "@/lib/constants";
import { ago, fmtTime, longDate, shiftDate, todayStr } from "@/lib/format";

const PAGE = 50;
const CAT_NAME = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));
const COUNTRY_NAME = Object.fromEntries(COUNTRIES.map((c) => [c.id, c.label]));
const NO_PREFS = { sources: [], favSources: [], favTopics: [], favCity: "", showLive: false, showX: false, liveCount: 2, liveSlots: [], xAccount: "" };
const BASE_TOPICS = TOPICS.map((t) => ({ ...t, custom: false }));

async function api(url, opt) {
  const r = await fetch(url, opt);
  let d = {};
  try {
    d = await r.json();
  } catch {}
  if (r.status === 401) window.location.href = "/login";
  return { ok: r.ok, status: r.status, d };
}
const post = (url, body) =>
  api(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });

/** Her yeni sekme/pencerede (ve tarayıcı kapandıktan sonra) şifre yeniden istenir. */
export default function Desk() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    let has = true;
    try {
      has = Boolean(sessionStorage.getItem("hm-tab"));
    } catch {}
    if (!has) {
      fetch("/api/logout", { method: "POST" }).finally(() => {
        window.location.href = "/login";
      });
      return;
    }
    setOk(true);
  }, []);
  return ok ? <DeskInner /> : <div className="gate" aria-busy="true" />;
}

function DeskInner() {
  const [cat, setCat] = useState(""); // "", yerel, ulusal, x
  const [country, setCountry] = useState("");
  const [topic, setTopic] = useState("");
  const [date, setDate] = useState(todayStr);
  const [posted, setPosted] = useState("all");
  const [q, setQ] = useState("");
  const [qd, setQd] = useState("");
  const [group, setGroup] = useState(true);
  const [onlyAl, setOnlyAl] = useState(false);
  const [onlySource, setOnlySource] = useState(null); // {id, name}
  const [prefs, setPrefs] = useState(null);
  const [topics, setTopics] = useState(BASE_TOPICS);
  const [streams, setStreams] = useState([]);

  const [res, setRes] = useState({ items: [], total: 0, hasMore: false, counts: [] });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [stale, setStale] = useState(false);
  const [widgets, setWidgets] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lb, setLb] = useState(-1);
  const [dlg, setDlg] = useState("");
  const [toast, setToast] = useState("");
  const [theme, setTheme] = useState("light");
  const [justId, setJustId] = useState(null);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [wide, setWide] = useState(true);

  const baseline = useRef(Math.floor(Date.now() / 1000));
  const alertSince = useRef(baseline.current);
  const reqId = useRef(0);
  const resRef = useRef(res);
  resRef.current = res;
  const toastTimer = useRef(null);
  const prevDate = useRef(null);
  const P = prefs || NO_PREFS;
  const srcKey = onlySource ? String(onlySource.id) : P.sources.join(",");
  const TOPIC_NAME = useMemo(() => Object.fromEntries(topics.map((t) => [t.id, t.label])), [topics]);

  const say = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 4000);
  }, []);

  // ---- tercihler, konular, yayınlar ----
  useEffect(() => {
    api("/api/prefs").then((r) => setPrefs(r.ok ? { ...NO_PREFS, ...r.d } : NO_PREFS));
  }, []);
  const savePrefs = useCallback(
    (patch) => {
      setPrefs((p) => ({ ...(p || NO_PREFS), ...patch }));
      api("/api/prefs", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }).then((r) => {
        if (!r.ok) say("Tercih kaydedilemedi");
      });
    },
    [say]
  );
  const toggleIn = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const loadTopics = useCallback(async () => {
    const r = await api("/api/topics");
    if (r.ok && Array.isArray(r.d)) setTopics(r.d);
  }, []);
  const loadStreams = useCallback(async () => {
    const r = await api("/api/streams");
    if (r.ok && Array.isArray(r.d)) setStreams(r.d);
  }, []);
  useEffect(() => {
    loadTopics();
    loadStreams();
  }, [loadTopics, loadStreams]);

  // ---- tema ve ekran genişliği ----
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme || "light");
    const m = window.matchMedia("(min-width: 1000px)");
    const f = () => setWide(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("hm-theme", next);
    } catch {}
    setTheme(next);
  };

  useEffect(() => {
    const id = setTimeout(() => setQd(q), 280);
    return () => clearTimeout(id);
  }, [q]);

  // ---- haberleri yükle ----
  const load = useCallback(
    async ({ append = false, quiet = false, soft = false } = {}) => {
      if (!prefs) return;
      const id = ++reqId.current;
      if (!quiet && !append) setLoading(true);
      const offset = append ? resRef.current.items.length : 0;
      const p = new URLSearchParams({
        cat: onlySource || cat === "x" ? "" : cat,
        kind: onlySource ? "" : cat === "x" ? "x" : "rss",
        country, topic, q: qd, date, posted, src: srcKey, alerts: onlyAl ? "1" : "0", group: group ? "1" : "0",
        offset: String(offset), limit: String(PAGE),
      });
      const r = await api("/api/items?" + p);
      if (id !== reqId.current) return;
      setLoading(false);
      if (!r.ok) {
        setErr(r.d.error || "Haberler yüklenemedi");
        return;
      }
      setErr("");
      if (append) {
        setRes((prev) => ({ ...r.d, items: [...prev.items, ...r.d.items.filter((x) => !prev.items.some((y) => y.id === x.id))] }));
      } else if (soft && resRef.current.items.length > PAGE) {
        setRes((prev) => ({ ...prev, counts: r.d.counts }));
        setStale(true);
      } else {
        setRes(r.d);
        setStale(false);
      }
    },
    [prefs, cat, onlySource, country, topic, qd, date, posted, srcKey, onlyAl, group]
  );
  useEffect(() => {
    load();
  }, [load]);

  const loadWidgets = useCallback(async () => {
    const r = await api("/api/widgets");
    if (r.ok) setWidgets(r.d);
    setNowSec(Math.floor(Date.now() / 1000));
  }, []);

  // ---- veri akışı: sayfa açıkken dakikada bir kontrol, 5 dakikadan eskiyse yeniler ----
  const loadRef = useRef(load);
  loadRef.current = load;
  const pollAlerts = useCallback(async () => {
    const r = await api("/api/new-alerts?since=" + alertSince.current);
    if (!r.ok) return;
    alertSince.current = r.d.now || alertSince.current;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    for (const it of r.d.items || []) {
      const n = new Notification("🔔 " + it.alert.join(", "), { body: `${it.title} (${it.source})` });
      n.onclick = () => {
        window.open(it.link, "_blank");
        n.close();
      };
    }
  }, []);
  useEffect(() => {
    let alive = true;
    const cycle = async () => {
      const t = await post("/api/tick");
      if (!alive) return;
      await loadWidgets();
      await loadRef.current({ quiet: true, soft: true });
      if (t.ok && !t.d.fresh && !t.d.skipped) say("Haberler güncellendi");
      pollAlerts();
    };
    loadWidgets();
    cycle();
    const id = setInterval(cycle, 60_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [loadWidgets, pollAlerts, say]);

  // ---- işlemler ----
  const refresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    const r = await post("/api/refresh");
    setRefreshing(false);
    if (r.ok && r.d.skipped) say("Başka bir çekme sürüyor, birazdan güncellenir");
    else if (r.ok) say(`${r.d.sources} kaynak tarandı · ${r.d.inserted} yeni haber${r.d.failed ? ` · ${r.d.failed} kaynakta hata` : ""}`);
    else say(r.d.error || "Çekme başarısız");
    await loadWidgets();
    await load({ quiet: true });
  };
  const afterSourceAdd = async () => {
    say("Yeni kaynak çekiliyor…");
    await refresh();
  };
  const logout = async () => {
    try {
      sessionStorage.removeItem("hm-tab");
    } catch {}
    await post("/api/logout");
    window.location.href = "/login";
  };
  const togglePosted = async (it) => {
    const next = !it.posted_at;
    const ts = Math.floor(Date.now() / 1000);
    const patch = (v) => setRes((prev) => ({ ...prev, items: prev.items.map((x) => (x.id === it.id ? { ...x, posted_at: v } : x)) }));
    patch(next ? ts : null);
    setJustId(next ? it.id : null);
    const r = await post("/api/items/posted", { ids: it.ids, posted: next });
    if (!r.ok) {
      patch(it.posted_at);
      say("İşaret kaydedilemedi");
      return;
    }
    setTimeout(() => load({ quiet: true, soft: true }), 900);
  };
  const viewSource = (id, name) => {
    prevDate.current = date;
    setOnlySource({ id, name });
    setDate("");
    setCountry("");
    setTopic("");
    setOnlyAl(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const clearSource = () => {
    setOnlySource(null);
    setDate(prevDate.current ?? todayStr());
  };
  const onStreamsChanged = async (newId) => {
    await loadStreams();
    if (newId) {
      const count = P.liveCount || 2;
      const slots = [0, 1, 2, 3].map((i) => P.liveSlots?.[i] ?? null);
      const free = slots.findIndex((x, i) => i < count && x == null);
      if (free >= 0) {
        slots[free] = newId;
        savePrefs({ liveSlots: slots, showLive: true });
      }
    }
  };

  // ---- sayaçlar (satırlar: kategori × ülke × tür × konu) ----
  const metric = (c) => (posted === "yes" ? c.p : posted === "no" ? c.n - c.p : c.n);
  const sum = (arr) => arr.reduce((a, c) => a + metric(c), 0);
  const rows = res.counts || [];
  const rssRows = rows.filter((c) => c.kind !== "x");
  const xRows = rows.filter((c) => c.kind === "x");
  const byCat = { yerel: sum(rssRows.filter((c) => c.category === "yerel")), ulusal: sum(rssRows.filter((c) => c.category === "ulusal")) };
  const all = sum(rssRows);
  const xTotal = sum(xRows);
  const kindRows = onlySource ? rows : cat === "x" ? xRows : rssRows;
  const viewRows = onlySource ? rows : cat === "x" ? xRows : rssRows.filter((c) => !cat || c.category === cat);
  const allN = kindRows.reduce((a, c) => a + c.n, 0);
  const allPosted = kindRows.reduce((a, c) => a + c.p, 0);
  const byCountry = {};
  for (const c of viewRows) byCountry[c.country] = (byCountry[c.country] || 0) + metric(c);
  const countryList = Object.keys(byCountry).sort((a, b) => (a === "TR" ? -1 : b === "TR" ? 1 : byCountry[b] - byCountry[a]));
  const byTopic = {};
  for (const c of viewRows) if (!country || c.country === country) byTopic[c.topic] = (byTopic[c.topic] || 0) + metric(c);
  const topicTotal = Object.values(byTopic).reduce((a, b) => a + b, 0);

  useEffect(() => {
    if (country && !countryList.includes(country) && rows.length) setCountry("");
  }, [country, countryList.join(","), rows.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const topicOrder = useMemo(() => [...topics.filter((t) => P.favTopics.includes(t.id)), ...topics.filter((t) => !P.favTopics.includes(t.id))], [topics, P.favTopics]);
  const favSet = useMemo(() => new Set(P.favSources), [P.favSources]);
  const imgItems = useMemo(() => res.items.filter((i) => i.image), [res.items]);
  const today = todayStr();
  const lastRefresh = widgets?.last;
  const xHandles = widgets?.xHandles || [];

  const emptyHint =
    widgets && widgets.sources?.total === 0
      ? "Henüz hiç kaynak yok. Üstten «Kaynaklar» → «Hazır kaynaklar» ile başla."
      : cat === "x"
        ? "Henüz X gönderisi yok. Kaynaklar'dan bir X hesabı ekle (ör. @saglikbakanligi). X için API anahtarı gerekir, ayrıntı README'de."
        : P.sources.length || onlySource
          ? "Seçili kaynaklardan bu filtrelerle haber bulunamadı."
          : date && date !== today
            ? "Bu güne ait haber yok. Başka bir gün seç ya da «Tüm günler»e bak."
            : "Bu filtrelerle haber bulunamadı.";

  return (
    <div className="desk">
      <div className="chrome">
        <header className="mast">
          <div className="mast-row">
            <div className="brand">
              <BrandMark size={38} />
              <h1>Haber Masası</h1>
            </div>
            <WorldClocks />
            <div className="mast-acts">
              <button className={"ibtn" + (P.showLive ? " on" : "")} aria-pressed={P.showLive} onClick={() => savePrefs({ showLive: !P.showLive })} aria-label="Canlı yayın panelini aç/kapat" title="Canlı yayın"><Icon name="tv" /></button>
              <button className={"ibtn" + (P.showX ? " on" : "")} aria-pressed={P.showX} onClick={() => savePrefs({ showX: !P.showX })} aria-label="X panelini aç/kapat" title="X paneli"><Icon name="xlogo" size={17} /></button>
              <button className="ibtn" onClick={refresh} disabled={refreshing} aria-label="Şimdi çek" title="Şimdi çek">
                <Icon name="refresh" className={refreshing ? "spin" : ""} />
              </button>
              <button className="ibtn" onClick={() => setDlg("alerts")} aria-label="Anahtar kelime uyarıları" title="Uyarılar"><Icon name="bell" /></button>
              <button className="ibtn" onClick={() => setDlg("sources")} aria-label="Kaynakları yönet" title="Kaynakları yönet"><Icon name="rss" /></button>
              <button className="ibtn" onClick={toggleTheme} aria-label={theme === "dark" ? "Gündüz moduna geç" : "Gece moduna geç"} title={theme === "dark" ? "Gündüz modu" : "Gece modu"}>
                <Icon name={theme === "dark" ? "sun" : "moon"} />
              </button>
              <button className="ibtn" onClick={logout} aria-label="Çıkış yap" title="Çıkış"><Icon name="logout" /></button>
            </div>
          </div>
          <Markets m={widgets?.markets} nowSec={nowSec} />
        </header>

        <div className="controls">
          <div className="tabs" role="tablist" aria-label="Haber kategorisi">
            {[{ id: "", label: "Tümü" }, ...CATEGORIES, { id: "x", label: "X" }].map((c) => (
              <button key={c.id} role="tab" aria-selected={cat === c.id} className={"tab" + (cat === c.id ? " on" : "")} onClick={() => { setCat(c.id); if (onlySource) clearSource(); }}>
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

          <div className="seg" role="radiogroup" aria-label="Yayın durumu">
            {[["all", "Tümü", allN], ["no", "Bekleyen", allN - allPosted], ["yes", "Yayında", allPosted]].map(([v, l, n]) => (
              <button key={v} role="radio" aria-checked={posted === v} className={posted === v ? "on" : ""} onClick={() => setPosted(v)}>
                {l} <b>{n}</b>
              </button>
            ))}
          </div>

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
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Haberlerde ara (tüm günler)" aria-label="Haberlerde ara" />
          </label>
          <label className="switch">
            <input type="checkbox" checked={group} onChange={(e) => setGroup(e.target.checked)} />
            <span>Benzerleri grupla</span>
          </label>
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
          <button className="chip add" onClick={() => setDlg("topics")} title="Kendi konunu ekle">
            <Icon name="plus" size={14} /> Konu ekle
          </button>
          <button className={"chip alert" + (onlyAl ? " on" : "")} aria-pressed={onlyAl} onClick={() => setOnlyAl(!onlyAl)}>
            <Icon name="bell" size={14} /> Uyarılı
          </button>
        </div>
      </div>

      <div className={"body" + (P.showLive ? " has-live" : "")}>
        {P.showLive && (
          <aside className="rail-l">
            <LivePanel P={P} streams={streams} savePrefs={savePrefs} onManage={() => setDlg("streams")} />
          </aside>
        )}

        <main className="feed" aria-busy={loading}>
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
                const favNames = [it, ...it.others].filter((x) => favSet.has(x.source_id)).map((x) => x.source);
                return (
                  <Card key={it.id} it={it} topicName={TOPIC_NAME[it.topic] || it.topic} catName={CAT_NAME[it.category]}
                    countryName={it.country && it.country !== "TR" ? COUNTRY_NAME[it.country] || it.country : ""}
                    isNew={it.fetched > baseline.current} showDay={!date} justId={justId}
                    fav={favNames.length > 0} favNames={[...new Set(favNames)]}
                    onFav={() => savePrefs({ favSources: toggleIn(P.favSources, it.source_id) })}
                    onSource={() => viewSource(it.source_id, it.source)}
                    onToggle={() => togglePosted(it)}
                    onImage={() => setLb(imgItems.findIndex((x) => x.id === it.id))} />
                );
              })}
              {res.hasMore && (
                <button className="btn more" onClick={() => load({ append: true })}>
                  Daha fazla göster ({res.total - res.items.length} haber daha)
                </button>
              )}
            </>
          )}
        </main>

        <aside className="side">
          {P.showX && (
            <XPanel handles={xHandles} account={P.xAccount} theme={theme}
              onAccount={(h) => savePrefs({ xAccount: h })} onClose={() => savePrefs({ showX: false })} />
          )}
          <details className="fold" open={wide}>
            <summary>Hava durumu ve veri durumu</summary>
            <WeatherPanel w={widgets?.weather} favCity={P.favCity} onFavCity={(c) => savePrefs({ favCity: c })} />
            <section className="panel" aria-label="Veri durumu">
              <h2 className="panel-h">Veri durumu</h2>
              <p className="status-l">
                {lastRefresh ? <>Son çekme <b>{fmtTime(lastRefresh.ts)}</b> <span className="muted">({ago(lastRefresh.ts)})</span></> : "Henüz çekilmedi"}
              </p>
              {widgets?.sources && (
                <p className="status-l">
                  {widgets.sources.total} kaynak
                  {widgets.sources.failing ? <> · <button className="link bad" onClick={() => setDlg("sources")}>{widgets.sources.failing} hatalı</button></> : null}
                </p>
              )}
              <p className="muted small">Panel açıkken veri 5 dakikada bir kendiliğinden yenilenir.</p>
              <button className="btn" onClick={refresh} disabled={refreshing}>
                <Icon name="refresh" size={16} className={refreshing ? "spin" : ""} /> {refreshing ? "Çekiliyor…" : "Şimdi çek"}
              </button>
            </section>
          </details>
        </aside>
      </div>

      {lb >= 0 && imgItems.length > 0 && <Lightbox items={imgItems} index={Math.min(lb, imgItems.length - 1)} onIndex={setLb} onClose={() => setLb(-1)} />}
      <SourcesDialog open={dlg === "sources"} onClose={() => setDlg("")} onAdded={afterSourceAdd} topics={topics} onManageTopics={() => setDlg("topics")} />
      <SourcePicker open={dlg === "picker"} onClose={() => setDlg("")} prefs={P} savePrefs={savePrefs} />
      <AlertsDialog open={dlg === "alerts"} onClose={() => setDlg("")} onChanged={() => load({ quiet: true })} />
      <TopicsDialog open={dlg === "topics"} onClose={() => setDlg("")} topics={topics} onChanged={async () => { await loadTopics(); load({ quiet: true }); }} />
      <StreamsDialog open={dlg === "streams"} onClose={() => setDlg("")} onChanged={onStreamsChanged} />
      <div className="toast" role="status" aria-live="polite">{toast}</div>
    </div>
  );
}
