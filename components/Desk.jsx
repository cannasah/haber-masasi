"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Icon, { StampMark } from "./Icon";
import { Markets, WeatherPanel } from "./Widgets";
import { Card } from "./Feed";
import Lightbox from "./Lightbox";
import { SourcesDialog, AlertsDialog } from "./Dialogs";
import { CATEGORIES, TOPICS } from "@/lib/constants";
import { ago, fmtTime, longDate, shiftDate, todayStr } from "@/lib/format";

const PAGE = 50;
const TOPIC_NAME = Object.fromEntries(TOPICS.map((t) => [t.id, t.label]));
const CAT_NAME = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));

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

function Clock() {
  const [t, setT] = useState(null);
  useEffect(() => {
    setT(new Date());
    const id = setInterval(() => setT(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  if (!t) return <div className="clock" aria-hidden="true" />;
  const f = (o) => new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", ...o }).format(t);
  return (
    <div className="clock" aria-label="Tarih ve saat">
      <span className="clock-d">{f({ weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
      <span className="clock-t">{f({ hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })}</span>
    </div>
  );
}

export default function Desk() {
  const [cat, setCat] = useState("");
  const [topic, setTopic] = useState("");
  const [date, setDate] = useState(todayStr);
  const [posted, setPosted] = useState("all");
  const [q, setQ] = useState("");
  const [qd, setQd] = useState("");
  const [group, setGroup] = useState(true);
  const [onlyAl, setOnlyAl] = useState(false);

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

  const say = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 4000);
  }, []);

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

  // ---- arama gecikmesi ----
  useEffect(() => {
    const id = setTimeout(() => setQd(q), 280);
    return () => clearTimeout(id);
  }, [q]);

  // ---- haberleri yükle ----
  const load = useCallback(
    async ({ append = false, quiet = false, soft = false } = {}) => {
      const id = ++reqId.current;
      if (!quiet && !append) setLoading(true);
      const offset = append ? resRef.current.items.length : 0;
      const p = new URLSearchParams({
        cat, topic, q: qd, date, posted, alerts: onlyAl ? "1" : "0", group: group ? "1" : "0",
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
    [cat, topic, qd, date, posted, onlyAl, group]
  );
  useEffect(() => {
    load();
  }, [load]);

  const loadWidgets = useCallback(async () => {
    const r = await api("/api/widgets");
    if (r.ok) setWidgets(r.d);
    setNowSec(Math.floor(Date.now() / 1000));
  }, []);

  // ---- 5 dakikalık veri akışı: sayfa açıkken dakikada bir kontrol eder ----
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
    else if (r.ok)
      say(`${r.d.sources} kaynak tarandı · ${r.d.inserted} yeni haber${r.d.failed ? ` · ${r.d.failed} kaynakta hata` : ""}`);
    else say(r.d.error || "Çekme başarısız");
    await loadWidgets();
    await load({ quiet: true });
  };
  const afterSourceAdd = async () => {
    say("Yeni kaynak çekiliyor…");
    await refresh();
  };
  const logout = async () => {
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

  // ---- sayaçlar ----
  const metric = (c) => (posted === "yes" ? c.p : posted === "no" ? c.n - c.p : c.n);
  const counts = res.counts || [];
  const byCat = {};
  let all = 0;
  let allPosted = 0;
  let allN = 0;
  for (const c of counts) {
    byCat[c.category] = (byCat[c.category] || 0) + metric(c);
    all += metric(c);
    allPosted += c.p;
    allN += c.n;
  }
  const byTopic = {};
  for (const c of counts) if (!cat || c.category === cat) byTopic[c.topic] = (byTopic[c.topic] || 0) + metric(c);

  const imgItems = useMemo(() => res.items.filter((i) => i.image), [res.items]);
  const today = todayStr();
  const lastRefresh = widgets?.last;

  const emptyHint =
    widgets && widgets.sources?.total === 0
      ? "Henüz hiç kaynak yok. Üstten «Kaynaklar» → «Hazır kaynaklar» ile başla."
      : date && date !== today
        ? "Bu güne ait haber yok. Başka bir gün seç ya da «Tüm günler»e bak."
        : "Bu filtrelerle haber bulunamadı.";

  return (
    <div className="desk">
      <div className="chrome">
        <header className="mast">
          <div className="mast-row">
            <div className="brand">
              <span className="brand-mark"><StampMark size={30} /></span>
              <div>
                <h1>Haber Masası</h1>
                <p>Çorlu · Trakya</p>
              </div>
            </div>
            <Clock />
            <div className="mast-acts">
              <button className="ibtn" onClick={refresh} disabled={refreshing} aria-label="Şimdi çek" title="Şimdi çek">
                <Icon name="refresh" className={refreshing ? "spin" : ""} />
              </button>
              <button className="ibtn" onClick={() => setDlg("alerts")} aria-label="Anahtar kelime uyarıları" title="Uyarılar"><Icon name="bell" /></button>
              <button className="ibtn" onClick={() => setDlg("sources")} aria-label="Kaynaklar" title="Kaynaklar"><Icon name="rss" /></button>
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
            {[{ id: "", label: "Tümü" }, ...CATEGORIES].map((c) => (
              <button key={c.id} role="tab" aria-selected={cat === c.id} className={"tab" + (cat === c.id ? " on" : "")}
                onClick={() => { setCat(c.id); }}>
                {c.label} <b>{c.id ? byCat[c.id] || 0 : all}</b>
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

          <label className="search">
            <Icon name="search" size={16} />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Haberlerde ara (tüm günler)" aria-label="Haberlerde ara" />
          </label>
          <label className="switch">
            <input type="checkbox" checked={group} onChange={(e) => setGroup(e.target.checked)} />
            <span>Benzerleri grupla</span>
          </label>
        </div>

        <div className="chips" role="group" aria-label="Konu">
          {[{ id: "", label: "Tüm konular" }, ...TOPICS].map((t) => {
            const n = t.id ? byTopic[t.id] || 0 : Object.values(byTopic).reduce((a, b) => a + b, 0);
            const on = !onlyAl && topic === t.id;
            return (
              <button key={t.id} className={"chip" + (on ? " on" : "") + (n === 0 && t.id ? " zero" : "")} aria-pressed={on}
                onClick={() => { setTopic(t.id); setOnlyAl(false); }}>
                {t.label} <b>{n}</b>
              </button>
            );
          })}
          <button className={"chip alert" + (onlyAl ? " on" : "")} aria-pressed={onlyAl} onClick={() => setOnlyAl(!onlyAl)}>
            <Icon name="bell" size={13} /> Uyarılı
          </button>
        </div>
      </div>

      <div className="body">
        <main className="feed" aria-busy={loading}>
          <div className="day-h">
            <h2>{q ? `“${q}” araması` : date ? longDate(date) : "Tüm günler"}</h2>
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
              {res.items.map((it) => (
                <Card key={it.id} it={it} topicName={TOPIC_NAME[it.topic] || it.topic} catName={CAT_NAME[it.category]}
                  isNew={it.fetched > baseline.current} showDay={!date}
                  justId={justId}
                  onToggle={() => togglePosted(it)}
                  onImage={() => setLb(imgItems.findIndex((x) => x.id === it.id))} />
              ))}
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
            <summary>Hava durumu ve durum</summary>
            <WeatherPanel w={widgets?.weather} />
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
      <SourcesDialog open={dlg === "sources"} onClose={() => setDlg("")} onAdded={afterSourceAdd} />
      <AlertsDialog open={dlg === "alerts"} onClose={() => setDlg("")} onChanged={() => load({ quiet: true })} />
      <div className="toast" role="status" aria-live="polite">{toast}</div>
    </div>
  );
}
