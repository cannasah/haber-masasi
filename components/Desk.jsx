"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import DeskHeader from "./DeskHeader";
import Icon from "./Icon";
import DeskFilters from "./desk/DeskFilters";
import DeskSidebar from "./desk/DeskSidebar";
import DeskDialogs from "./desk/DeskDialogs";
import DeskLiveRail from "./desk/DeskLiveRail";
import NewsFeed from "./desk/NewsFeed";
import { CATEGORIES, COUNTRIES } from "@/lib/constants";
import useDeskPreferences from "./desk/hooks/useDeskPreferences";
import useDeskData from "./desk/hooks/useDeskData";
import useDeskActions from "./desk/hooks/useDeskActions";
import { LIVE, clamp } from "@/lib/live";
import { fmtTime, longDate, shiftDate, todayStr } from "@/lib/format";

const CAT_NAME = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));
const COUNTRY_NAME = Object.fromEntries(COUNTRIES.map((c) => [c.id, c.label]));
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
  const [fromTime, setFromTime] = useState("");
  const [toTime, setToTime] = useState("");
  const [posted, setPosted] = useState("all");
  const [q, setQ] = useState("");
  const [qd, setQd] = useState("");
  const [group, setGroup] = useState(true);
  const [onlyAl, setOnlyAl] = useState(false);
  const [onlySource, setOnlySource] = useState(null); // {id, name}

  const [lb, setLb] = useState(-1);
  const [dlg, setDlg] = useState("");
  const [toast, setToast] = useState("");
  const [justId, setJustId] = useState(null);
  const [wide, setWide] = useState(true);
  const [liveW, setLiveW] = useState(0);

  const toastTimer = useRef(null);
  const prevDate = useRef(null);
  const bodyRef = useRef(null);
  const railRef = useRef(null);
  const newsWindowRef = useRef(null);

  const say = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 4000);
  }, []);

  const { prefs, topics, streams, theme, P, savePrefs, toggleIn, loadTopics, loadStreams, toggleTheme } = useDeskPreferences(say);
  const showMarkets = P.showMarkets !== false;
  const showClocks = P.showClocks !== false;
  const showWeather = P.showWeather !== false;
  const hasSide = showMarkets || showClocks || showWeather;
  const srcKey = onlySource ? String(onlySource.id) : P.sources.join(",");
  const TOPIC_NAME = useMemo(() => Object.fromEntries(topics.map((t) => [t.id, t.label])), [topics]);
  const { res, setRes, resRef, loading, err, stale, widgets, refreshing, nowSec, baseline, load, refresh } = useDeskData({ prefs, cat, onlySource, country, topic, qd, date, posted, srcKey, onlyAl, group, fromTime, toTime, say });

  // ---- tema ve ekran genişliği ----
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1000px)");
    const f = () => setWide(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);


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
  const startSideResize = (e) => {
    if (!bodyRef.current || e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX;
    const body = bodyRef.current;
    const startW = body.querySelector(".side")?.getBoundingClientRect().width || P.sideWidth || 340;
    let last = startW;
    const move = (ev) => {
      last = clamp(startW + (startX - ev.clientX), 250, 680);
      body.style.setProperty("--side-w", last + "px");
    };
    const finish = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      document.body.classList.remove("resizing");
      savePrefs({ sideWidth: Math.round(last) });
    };
    document.body.classList.add("resizing");
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish, { once: true });
    window.addEventListener("pointercancel", finish, { once: true });
  };
  const sideResizeKey = (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const current = P.sideWidth || bodyRef.current?.querySelector(".side")?.getBoundingClientRect().width || 340;
    const delta = (e.shiftKey ? 80 : 20) * (e.key === "ArrowLeft" ? 1 : -1);
    savePrefs({ sideWidth: clamp(current + delta, 250, 680) });
  };
  const resizeKey = (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const base = P.liveWidth || liveW || 700;
    const step = (e.shiftKey ? 100 : 20) * (e.key === "ArrowRight" ? 1 : -1);
    savePrefs({ liveWidth: clamp(base + step, LIVE.minW, LIVE.maxW) });
  };

  // Haber penceresinin yüksekliği sürüklenerek ayarlanır ve kullanıcı tercihine kaydedilir.
  const startNewsResize = (e) => {
    if (!newsWindowRef.current) return;
    e.preventDefault();
    const startY = e.clientY;
    const startH = newsWindowRef.current.getBoundingClientRect().height;
    const maxH = Math.max(280, window.innerHeight - 160);
    let last = startH;
    const move = (ev) => {
      last = clamp(startH + (ev.clientY - startY), 280, maxH);
      if (newsWindowRef.current) newsWindowRef.current.style.height = `${last}px`;
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.classList.remove("resizing");
      savePrefs({ newsHeight: Math.round(last) });
    };
    document.body.classList.add("resizing");
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const resizeNewsKey = (e) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const base = P.newsHeight || newsWindowRef.current?.getBoundingClientRect().height || 520;
    const step = (e.shiftKey ? 100 : 24) * (e.key === "ArrowDown" ? 1 : -1);
    savePrefs({ newsHeight: clamp(base + step, 280, Math.max(280, window.innerHeight - 160)) });
  };



  // ---- işlemler ----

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

  const handlers = useDeskActions({
    setRes, setJustId, load, savePrefs, toggleIn, P, date,
    setOnlySource, setDate, setCountry, setTopic, setOnlyAl,
    resRef, setLb, say, prevDate,
  });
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
      <DeskHeader P={P} savePrefs={savePrefs} refresh={refresh} refreshing={refreshing} lastRefresh={lastRefresh} fmtTime={fmtTime} failing={failing} setDlg={setDlg} openX={openX} toggleTheme={toggleTheme} theme={theme} logout={logout} />

      <div className={"body" + (P.showLive ? " has-live" : "") + (hasSide ? " has-side" : "")} ref={bodyRef} style={{ "--live-w": P.liveWidth ? P.liveWidth + "px" : AUTO_LIVE_W, "--side-w": P.sideWidth ? P.sideWidth + "px" : "clamp(260px, 17vw, 560px)" }}>
        <DeskLiveRail P={P} streams={streams} savePrefs={savePrefs} setDlg={setDlg} liveW={liveW} railRef={railRef} startResize={startResize} resizeKey={resizeKey} />

        <main className="feed" aria-busy={loading}>
          <DeskFilters P={P} savePrefs={savePrefs} setDlg={setDlg} cat={cat} setCat={setCat} onlySource={onlySource} clearSource={clearSource} all={all} xTotal={xTotal} byCat={byCat} date={date} setDate={setDate} today={today} fromTime={fromTime} setFromTime={setFromTime} toTime={toTime} setToTime={setToTime} posted={posted} setPosted={setPosted} allN={allN} allPosted={allPosted} q={q} setQ={setQ} group={group} setGroup={setGroup} countryList={countryList} country={country} setCountry={setCountry} byCountry={byCountry} topicOrder={topicOrder} byTopic={byTopic} topicTotal={topicTotal} onlyAl={onlyAl} setOnlyAl={setOnlyAl} topic={topic} setTopic={setTopic} TOPIC_NAME={TOPIC_NAME} COUNTRY_NAME={COUNTRY_NAME} toggleIn={toggleIn} />

          <section className="news-panel" aria-label="Haber akışı">
            <header className="news-window-head">
              <div className="news-window-title">
                <h2>Haber akışı</h2>
                <span>Güncel haberler ve kaynak akışı</span>
              </div>
            </header>
            <div className="news-window" ref={newsWindowRef} style={P.newsHeight ? { height: `${P.newsHeight}px` } : undefined}>
              <NewsFeed onlySource={onlySource} clearSource={clearSource} q={q} date={date} longDate={longDate} res={res} posted={posted} allPosted={allPosted} stale={stale} load={load} err={err} loading={loading} emptyHint={emptyHint} handlers={handlers} favSet={favSet} TOPIC_NAME={TOPIC_NAME} CAT_NAME={CAT_NAME} COUNTRY_NAME={COUNTRY_NAME} baseline={baseline} justId={justId} setLb={setLb} />
            </div>
            <div className="news-window-resizer" role="separator" aria-orientation="horizontal" tabIndex={0}
              aria-label="Haber akışı penceresinin yüksekliğini ayarla" title="Sürükleyerek haber penceresinin yüksekliğini ayarla"
              onPointerDown={startNewsResize} onKeyDown={resizeNewsKey} />
          </section>
        </main>

        {hasSide && <div className="side-resizer" role="separator" aria-orientation="vertical" tabIndex={0}
          aria-label="Sağ panellerin genişliğini ayarla; sürükle veya sağ/sol ok tuşlarını kullan"
          aria-valuemin={250} aria-valuemax={680} aria-valuenow={P.sideWidth || undefined}
          onPointerDown={startSideResize} onKeyDown={sideResizeKey} />}
        {hasSide && <DeskSidebar showMarkets={showMarkets} showClocks={showClocks} showWeather={showWeather}
          widgets={widgets} nowSec={nowSec} P={P} savePrefs={savePrefs} />}
      </div>

      <DeskDialogs lb={lb} imgItems={imgItems} setLb={setLb} dlg={dlg} setDlg={setDlg} afterSourceAdd={afterSourceAdd} topics={topics} load={load} loadTopics={loadTopics} P={P} savePrefs={savePrefs} onStreamsChanged={onStreamsChanged} />
      <div className="toast" role="status" aria-live="polite">{toast}</div>
    </div>
  );
}
