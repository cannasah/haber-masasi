"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Icon, { StampMark } from "./Icon";
import { Markets, WeatherPanel } from "./Widgets";
import { Card } from "./Feed";
import Lightbox from "./Lightbox";
import { SourcesDialog, AlertsDialog, SourcePicker } from "./Dialogs";
import { CATEGORIES, COUNTRIES, TOPICS } from "@/lib/constants";
import { ago, fmtTime, longDate, shiftDate, todayStr } from "@/lib/format";

const PAGE = 50;
const TOPIC_NAME = Object.fromEntries(TOPICS.map((t) => [t.id, t.label]));
const CAT_NAME = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));
const COUNTRY_NAME = Object.fromEntries(COUNTRIES.map((c) => [c.id, c.label]));
const NO_PREFS = { sources: [], favSources: [], favTopics: [], favCity: "" };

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
  const [country, setCountry] = useState("");
  const [topic, setTopic] = useState("");
  const [date, setDate] = useState(todayStr);
  const [posted, setPosted] = useState("all");
  const [q, setQ] = useState("");
  const [qd, setQd] = useState("");
  const [group, setGroup] = useState(true);
  const [onlyAl, setOnlyAl] = useState(false);
  const [prefs, setPrefs] = useState(null);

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
  const P = prefs || NO_PREFS;
  const srcKey = P.sources.join(",");

  const say = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 4000);
  }, []);

  // ---- tercihler (seçili kaynaklar, favoriler): veritabanında saklanır ----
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
        cat, country, topic, q: qd, date, posted, src: srcKey, alerts: onlyAl ? "1" : "0", group: group ? "1" : "0",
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
    [prefs, cat, country, topic, qd, date, posted, srcKey, onlyAl, group]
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

  // ---- sayaçlar (satırlar: kategori × ülke × konu) ----
  const metric = (c) => (posted === "yes" ? c.p : posted === "no" ? c.n - c.p : c.n);
  const counts = res.counts || [];
  const byCat = {};
  let all = 0, allPosted = 0, allN = 0;
  for (const c of counts) {
    byCat[c.category] = (byCat[c.category] || 0) + metric(c);
    all += metric(c);
    allPosted += c.p;
    allN += c.n;
  }
  const inCat = counts.filter((c) => !cat || c.category === cat);
  const byCountry = {};
  for (const c of inCat) byCountry[c.country] = (byCountry[c.country] || 0) + metric(c);
  const countryList = Object.keys(byCountry).sort((a, b) => (a === "TR" ? -1 : b === "TR" ? 1 : byCountry[b] - byCountry[a]));
  const byTopic = {};
  for (const c of inCat) if (!country || c.country === country) byTopic[c.topic] = (byTopic[c.topic] || 0) + metric(c);
  const topicTotal = Object.values(byTopic).reduce((a, b) => a + b, 0);

  useEffect(() => {
    if (country && !countryList.includes(country) && counts.length) setCountry("");
  }, [country, countryList.join(","), counts.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const topicOrder = useMemo(() => {
    const fav = TOPICS.filter((t) => P.favTopics.includes(t.id));
    return [...fav, ...TOPICS.filter((t) => !P.favTopics.includes(t.id))];
  }, [P.favTopics]);

  const favSet = useMemo(() => new Set(P.favSources), [P.favSources]);
  const imgItems = useMemo(() => res.items.filter((i) => i.image), [res.items]);
  const today = todayStr();
  const lastRefresh = widgets?.last;

  const emptyHint =
    widgets && widgets.sources?.total === 0
      ? "Henüz hiç kaynak yok. Üstten «Kaynaklar» → «Hazır kaynaklar» ile başla."
      : P.sources.length
        ? "Seçili kaynaklardan bu filtrelerle haber bulunamadı. «Kaynaklar» düğmesinden seçimi değiştirebilirsin."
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
              <h1>Haber Masası</h1>
            </div>
            <Clock />
            <div className="mast-acts">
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
            {[{ id: "", label: "Tümü" }, ...CATEGORIES].map((c) => (
              <button key={c.id} role="tab" aria-selected={cat === c.id} className={"tab" + (cat === c.id ? " on" : "")} onClick={() => setCat(c.id)}>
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
          <button className={"chip alert" + (onlyAl ? " on" : "")} aria-pressed={onlyAl} onClick={() => setOnlyAl(!onlyAl)}>
            <Icon name="bell" size={14} /> Uyarılı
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
              {res.items.map((it) => {
                const favNames = [it, ...it.others].filter((x) => favSet.has(x.source_id)).map((x) => x.source);
                return (
                  <Card key={it.id} it={it} topicName={TOPIC_NAME[it.topic] || it.topic} catName={CAT_NAME[it.category]}
                    countryName={it.country && it.country !== "TR" ? COUNTRY_NAME[it.country] || it.country : ""}
                    isNew={it.fetched > baseline.current} showDay={!date} justId={justId}
                    fav={favNames.length > 0} favNames={[...new Set(favNames)]}
                    onFav={() => savePrefs({ favSources: toggleIn(P.favSources, it.source_id) })}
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
      <SourcesDialog open={dlg === "sources"} onClose={() => setDlg("")} onAdded={afterSourceAdd} />
      <SourcePicker open={dlg === "picker"} onClose={() => setDlg("")} prefs={P} savePrefs={savePrefs} />
      <AlertsDialog open={dlg === "alerts"} onClose={() => setDlg("")} onChanged={() => load({ quiet: true })} />
      <div className="toast" role="status" aria-live="polite">{toast}</div>
    </div>
  );
}
