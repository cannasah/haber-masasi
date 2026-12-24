"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Icon from "./Icon";
import LivePanel from "./LivePanel";
import { MarketsPanel, ClocksPanel, WeatherPanel } from "./Widgets";
import { Card } from "./Feed";
import { CATEGORIES, COUNTRIES, TOPICS } from "@/lib/constants";
import { LIVE, clamp } from "@/lib/live";
import { fmtTime, longDate, shiftDate, todayStr } from "@/lib/format";

// Pencereler yalnızca açıldığında yüklenir (ilk açılış daha hafif olur)
const Lightbox = dynamic(() => import("./Lightbox"), { ssr: false });
const SourcesDialog = dynamic(() => import("./Dialogs").then((m) => m.SourcesDialog), { ssr: false });
const AlertsDialog = dynamic(() => import("./Dialogs").then((m) => m.AlertsDialog), { ssr: false });
const SourcePicker = dynamic(() => import("./Dialogs").then((m) => m.SourcePicker), { ssr: false });
const TopicsDialog = dynamic(() => import("./Dialogs").then((m) => m.TopicsDialog), { ssr: false });
const StreamsDialog = dynamic(() => import("./Dialogs").then((m) => m.StreamsDialog), { ssr: false });

const PAGE = 50;
const CAT_NAME = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));
const COUNTRY_NAME = Object.fromEntries(COUNTRIES.map((c) => [c.id, c.label]));
const NO_PREFS = { sources: [], favSources: [], favTopics: [], favCity: "", showLive: false, liveCount: LIVE.defaultTiles, liveCols: LIVE.defaultCols, liveWidth: 0, liveSlots: [] };
const BASE_TOPICS = TOPICS.map((t) => ({ ...t, custom: false }));
const AUTO_LIVE_W = "clamp(520px, 40vw, 1400px)";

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
  const [liveW, setLiveW] = useState(0);

  const baseline = useRef(Math.floor(Date.now() / 1000));
  const alertSince = useRef(baseline.current);
  const reqId = useRef(0);
  const resRef = useRef(res);
  resRef.current = res;
  const toastTimer = useRef(null);
  const prevDate = useRef(null);
  const bodyRef = useRef(null);
  const railRef = useRef(null);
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

  // ---- canlı yayın paneli genişliği ----
  const measureLive = useCallback(() => {
    if (railRef.current) setLiveW(Math.round(railRef.current.getBoundingClientRect().width));
  }, []);
  useEffect(() => {
    if (!P.showLive) return;
    measureLive();
    let t;
    const onResize = () => {
      clearTimeout(t);
      t = setTimeout(measureLive, 200);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      clearTimeout(t);
    };
  }, [P.showLive, P.liveWidth, measureLive]);

  const startResize = (e) => {
    if (!railRef.current || !bodyRef.current) return;
    e.preventDefault();
    const startX = e.clientX;
    const startW = railRef.current.getBoundingClientRect().width;
    const body = bodyRef.current;
    let last = startW;
    const move = (ev) => {
      last = clamp(startW + (ev.clientX - startX), LIVE.minW, LIVE.maxW);
      body.style.setProperty("--live-w", last + "px");
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.classList.remove("resizing");
      savePrefs({ liveWidth: Math.round(last) });
    };
    document.body.classList.add("resizing");
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const resizeKey = (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const base = P.liveWidth || liveW || 700;
    const step = (e.shiftKey ? 100 : 20) * (e.key === "ArrowRight" ? 1 : -1);
    savePrefs({ liveWidth: clamp(base + step, LIVE.minW, LIVE.maxW) });
  };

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

  // ---- veri akışı: 5 dakikada bir kontrol; yalnızca gerçekten yenileme yapıldığında ağır listeleri tekrar yükle ----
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
    let busy = false;
    const cycle = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const t = await post("/api/tick");
        if (!alive) return;
        if (t.ok && !t.d.fresh && !t.d.skipped) {
          await Promise.all([loadWidgets(), loadRef.current({ quiet: true, soft: true })]);
          if (!alive) return;
          say("Haberler güncellendi");
        }
        await pollAlerts();
      } finally {
        busy = false;
      }
    };
    const onVisible = () => !document.hidden && cycle();
    loadWidgets();
    cycle();
    const id = setInterval(cycle, 300_000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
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
  const openX = () => {
    const w = 430;
    const h = Math.min(900, window.screen.availHeight - 80);
    window.open("https://x.com/home", "x-mobil", `popup=yes,width=${w},height=${h},left=${Math.max(0, window.screenX + window.outerWidth - w - 24)},top=40`);
  };
  const onStreamsChanged = async (newId) => {
    await loadStreams();
    if (newId) {
      const count = P.liveCount || LIVE.defaultTiles;
      const slots = Array.from({ length: LIVE.maxTiles }, (_, i) => P.liveSlots?.[i] ?? null);
      const free = slots.findIndex((x, i) => i < count && x == null);
      if (free >= 0) {
        slots[free] = newId;
        savePrefs({ liveSlots: slots, showLive: true });
      }
    }
  };

  // Kart işleyicileri sabit kalır: haber kartları gereksiz yere yeniden çizilmez
  const hRef = useRef({});
  hRef.current = {
    togglePosted: async (it) => {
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
    },
    favSource: (it) => savePrefs({ favSources: toggleIn(P.favSources, it.source_id) }),
    viewSource: (it) => {
      prevDate.current = date;
      setOnlySource({ id: it.source_id, name: it.source });
      setDate("");
      setCountry("");
      setTopic("");
      setOnlyAl(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    openImage: (it) => setLb(resRef.current.items.filter((i) => i.image).findIndex((x) => x.id === it.id)),
  };
  const handlers = useMemo(
    () => ({
      togglePosted: (it) => hRef.current.togglePosted(it),
      favSource: (it) => hRef.current.favSource(it),
      viewSource: (it) => hRef.current.viewSource(it),
      openImage: (it) => hRef.current.openImage(it),
    }),
    []
  );
  const clearSource = () => {
    setOnlySource(null);
    setDate(prevDate.current ?? todayStr());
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
  const failing = widgets?.sources?.failing || 0;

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
      <header className="mast">
        <nav className="mast-bar" aria-label="Araçlar">
          <button className={"hbtn" + (P.showLive ? " on" : "")} aria-pressed={P.showLive} onClick={() => savePrefs({ showLive: !P.showLive })} title="Canlı yayın alanını aç/kapat">
            <Icon name="tv" size={18} /><span>Canlı yayın</span>
          </button>
          <button className="hbtn" onClick={refresh} disabled={refreshing} title="Haberleri, kurları ve havayı şimdi güncelle">
            <Icon name="refresh" size={18} className={refreshing ? "spin" : ""} />
            <span>{refreshing ? "Güncelleniyor…" : "Güncelle"}{lastRefresh && !refreshing ? <small> · {fmtTime(lastRefresh.ts)}</small> : null}</span>
          </button>
          <button className="hbtn" onClick={() => setDlg("alerts")} title="Anahtar kelime uyarıları">
            <Icon name="bell" size={18} /><span>Uyarılar</span>
          </button>
          <button className="hbtn" onClick={() => setDlg("sources")} title="Kaynakları yönet">
            <Icon name="rss" size={18} /><span>Kaynaklar</span>
            {failing > 0 && <b className="badge-n" title={failing + " kaynakta hata var"}>{failing}</b>}
          </button>
          <a className="hbtn" href="/admin" title="Kullanıcı yönetimi">
            <Icon name="users" size={18} /><span>Yönetim</span>
          </a>
          <button className="hbtn" onClick={openX} title="X'i telefon boyutunda ayrı pencerede aç">
            <Icon name="xlogo" size={16} /><span>X</span>
          </button>
          <button className="hbtn" onClick={toggleTheme} title={theme === "dark" ? "Gündüz moduna geç" : "Gece moduna geç"}>
            <Icon name={theme === "dark" ? "sun" : "moon"} size={18} /><span>{theme === "dark" ? "Gündüz" : "Gece"}</span>
          </button>
          <button className="hbtn" onClick={logout} title="Çıkış yap">
            <Icon name="logout" size={18} /><span>Çıkış</span>
          </button>
        </nav>
      </header>

      <div className={"body" + (P.showLive ? " has-live" : "")} ref={bodyRef} style={{ "--live-w": P.liveWidth ? P.liveWidth + "px" : AUTO_LIVE_W }}>
        {P.showLive && (
          <div className="rail-l">
            <div className="rail-scroll" ref={railRef}>
              <LivePanel P={P} streams={streams} savePrefs={savePrefs} onManage={() => setDlg("streams")} effectiveWidth={liveW} />
            </div>
            <div className="resizer" role="separator" aria-orientation="vertical" tabIndex={0}
              aria-label="Canlı yayın alanının genişliği: sürükle ya da sağ/sol ok tuşlarına bas"
              aria-valuemin={LIVE.minW} aria-valuemax={LIVE.maxW} aria-valuenow={P.liveWidth || liveW || undefined}
              onPointerDown={startResize} onKeyDown={resizeKey} />
          </div>
        )}

        <main className="feed" aria-busy={loading}>
          <div className="chrome">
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
                const favNames = [...new Set([it, ...it.others].filter((x) => favSet.has(x.source_id)).map((x) => x.source))];
                const isFav = favNames.length > 0 || (it.srcIds || []).some((id) => favSet.has(id));
                return (
                  <Card key={it.id} it={it} handlers={handlers}
                    topicName={TOPIC_NAME[it.topic] || it.topic} catName={CAT_NAME[it.category]}
                    countryName={it.country && it.country !== "TR" ? COUNTRY_NAME[it.country] || it.country : ""}
                    isNew={it.fetched > baseline.current} showDay={!date} just={justId === it.id}
                    fav={isFav} favNames={favNames.join(", ")} />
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
          <details className="fold" open={wide}>
            <summary>Piyasalar, saatler ve hava durumu</summary>
            <MarketsPanel m={widgets?.markets} nowSec={nowSec} />
            <ClocksPanel />
            <WeatherPanel w={widgets?.weather} favCity={P.favCity} onFavCity={(c) => savePrefs({ favCity: c })} />
          </details>
        </aside>
      </div>

      {lb >= 0 && imgItems.length > 0 && <Lightbox items={imgItems} index={Math.min(lb, imgItems.length - 1)} onIndex={setLb} onClose={() => setLb(-1)} />}
      {dlg === "sources" && <SourcesDialog open onClose={() => setDlg("")} onAdded={afterSourceAdd} topics={topics} onManageTopics={() => setDlg("topics")} />}
      {dlg === "picker" && <SourcePicker open onClose={() => setDlg("")} prefs={P} savePrefs={savePrefs} />}
      {dlg === "alerts" && <AlertsDialog open onClose={() => setDlg("")} onChanged={() => load({ quiet: true })} />}
      {dlg === "topics" && <TopicsDialog open onClose={() => setDlg("")} topics={topics} onChanged={async () => { await loadTopics(); load({ quiet: true }); }} />}
      {dlg === "streams" && <StreamsDialog open onClose={() => setDlg("")} onChanged={onStreamsChanged} />}
      <div className="toast" role="status" aria-live="polite">{toast}</div>
    </div>
  );
}
