"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const PAGE_SIZE = 50;

async function api(url, options) {
  const response = await fetch(url, options);
  let data = {};
  try {
    data = await response.json();
  } catch {}
  if (response.status === 401) window.location.href = "/login";
  return { ok: response.ok, data };
}

const post = (url, body) => api(url, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body || {}),
});

export default function useDeskData({ prefs, cat, onlySource, country, topic, qd, date, posted, srcKey, onlyAl, group, fromTime, toTime, say }) {
  const [res, setRes] = useState({ items: [], total: 0, hasMore: false, counts: [] });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [stale, setStale] = useState(false);
  const [widgets, setWidgets] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  const baseline = useRef(Math.floor(Date.now() / 1000));
  const alertSince = useRef(baseline.current);
  const reqId = useRef(0);
  const resRef = useRef(res);
  resRef.current = res;

  const load = useCallback(async ({ append = false, quiet = false, soft = false } = {}) => {
    if (!prefs) return;
    const id = ++reqId.current;
    if (!quiet && !append) setLoading(true);
    const offset = append ? resRef.current.items.length : 0;
    const params = new URLSearchParams({
      cat: onlySource || cat === "x" ? "" : cat,
      kind: onlySource ? "" : cat === "x" ? "x" : "rss",
      country,
      topic,
      q: qd,
      date,
      fromTime,
      toTime,
      posted,
      src: srcKey,
      alerts: onlyAl ? "1" : "0",
      group: group ? "1" : "0",
      offset: String(offset),
      limit: String(PAGE_SIZE),
    });
    const result = await api("/api/items?" + params);
    if (id !== reqId.current) return;
    setLoading(false);
    if (!result.ok) {
      setErr(result.data.error || "Haberler yüklenemedi");
      return;
    }
    setErr("");
    if (append) {
      setRes((previous) => ({
        ...result.data,
        items: [...previous.items, ...result.data.items.filter((item) => !previous.items.some((old) => old.id === item.id))],
      }));
    } else if (soft && resRef.current.items.length > PAGE_SIZE) {
      setRes((previous) => ({ ...previous, counts: result.data.counts }));
      setStale(true);
    } else {
      setRes(result.data);
      setStale(false);
    }
  }, [prefs, cat, onlySource, country, topic, qd, date, posted, srcKey, onlyAl, group, fromTime, toTime]);

  useEffect(() => {
    load();
  }, [load]);

  const loadWidgets = useCallback(async () => {
    const result = await api("/api/widgets");
    if (result.ok) setWidgets(result.data);
    setNowSec(Math.floor(Date.now() / 1000));
  }, []);

  const loadRef = useRef(load);
  loadRef.current = load;

  const pollAlerts = useCallback(async () => {
    const result = await api("/api/new-alerts?since=" + alertSince.current);
    if (!result.ok) return;
    alertSince.current = result.data.now || alertSince.current;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    for (const item of result.data.items || []) {
      const notification = new Notification("🔔 " + item.alert.join(", "), {
        body: `${item.title} (${item.source})`,
      });
      notification.onclick = () => {
        window.open(item.link, "_blank");
        notification.close();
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
        const tick = await post("/api/tick");
        if (!alive) return;
        if (tick.ok && !tick.data.fresh && !tick.data.skipped) {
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
    const interval = setInterval(cycle, 300_000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loadWidgets, pollAlerts, say]);

  const refresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    const result = await post("/api/refresh");
    setRefreshing(false);
    if (result.ok && result.data.skipped) say("Başka bir çekme sürüyor, birazdan güncellenir");
    else if (result.ok) say(`${result.data.sources} kaynak tarandı · ${result.data.inserted} yeni haber${result.data.failed ? ` · ${result.data.failed} kaynakta hata` : ""}`);
    else say(result.data.error || "Çekme başarısız");
    await loadWidgets();
    await load({ quiet: true });
  };

  return { res, setRes, resRef, loading, err, stale, setStale, widgets, refreshing, nowSec, baseline, load, loadWidgets, refresh };
}
