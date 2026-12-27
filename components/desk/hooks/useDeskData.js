"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { mergeNewsPage } from "@/lib/desk-ui";

const PAGE_SIZE = 50;

async function api(url, options) {
  try {
    const response = await fetch(url, options);
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) window.location.href = "/login";
    return { ok: response.ok, data };
  } catch (error) {
    return { ok: false, aborted: error?.name === "AbortError", data: { error: "Sunucuya ulaşılamadı. Tekrar dene." } };
  }
}

const post = (url, body) => api(url, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body || {}),
});

export default function useDeskData({ prefs, cat, onlySource, country, topic, qd, date, posted, srcKey, onlyAl, group, fromTime, toTime, say }) {
  const [res, setRes] = useState({ items: [], total: 0, hasMore: false, counts: [] });
  const [loading, setLoading] = useState(true);
  const [appending, setAppending] = useState(false);
  const [appendError, setAppendError] = useState("");
  const [err, setErr] = useState("");
  const [stale, setStale] = useState(false);
  const [widgets, setWidgets] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  const baseline = useRef(Math.floor(Date.now() / 1000));
  const alertSince = useRef(baseline.current);
  const active = useRef(null);
  const page = useRef({ key: null, offset: 0 });
  const refreshBusy = useRef(false);
  const resRef = useRef(res);
  resRef.current = res;

  // Yalnız haber sorgusunu etkileyen değerler: tema/panel/favori değişince liste sıfırlanmaz.
  const ready = Boolean(prefs);
  const queryKey = new URLSearchParams({
    cat: onlySource || cat === "x" ? "" : cat,
    kind: onlySource ? "" : cat === "x" ? "x" : "rss",
    country, topic, q: qd, date, fromTime, toTime, posted, src: srcKey,
    alerts: onlyAl ? "1" : "0", group: group ? "1" : "0",
  }).toString();

  const load = useCallback(async ({ append = false, quiet = false, soft = false } = {}) => {
    if (!ready) return;
    // Aynı anda iki sayfalama isteği veya arka plan yenilemesinin sayfalamayı ezmesi önlenir.
    if (append && (active.current || page.current.key !== queryKey || !resRef.current.hasMore)) return;
    if (soft && active.current) return;

    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    if (!append) setAppending(false);
    if (!quiet && !append) setLoading(true);
    if (append) setAppending(true);
    setAppendError("");

    const offset = append ? page.current.offset : 0;
    if (!append && !soft) page.current = { key: null, offset: 0 };
    const params = new URLSearchParams(queryKey);
    params.set("offset", String(offset));
    params.set("limit", String(PAGE_SIZE));
    try {
      const result = await api("/api/items?" + params, { signal: controller.signal });
      if (active.current !== controller || controller.signal.aborted) return;
      if (!result.ok || !Array.isArray(result.data.items)) {
        if (append) setAppendError(result.data.error || "Daha fazla haber yüklenemedi");
        else if (!soft) setErr(result.data.error || "Haberler yüklenemedi");
        return;
      }

      setErr("");
      if (append) {
        page.current = { key: queryKey, offset: offset + result.data.items.length };
        setRes((previous) => ({ ...result.data, items: mergeNewsPage(previous.items, result.data.items) }));
      } else if (soft && page.current.key === queryKey && page.current.offset > PAGE_SIZE) {
        setRes((previous) => ({ ...previous, counts: result.data.counts }));
        setStale(true);
      } else {
        page.current = { key: queryKey, offset: result.data.items.length };
        setRes(result.data);
        setStale(false);
      }
    } finally {
      if (active.current === controller) {
        active.current = null;
        setLoading(false);
        setAppending(false);
      }
    }
  }, [ready, queryKey]);

  useEffect(() => {
    load();
    return () => {
      active.current?.abort();
      active.current = null;
    };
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
      try {
        const notification = new Notification("🔔 " + item.alert.join(", "), {
          body: `${item.title} (${item.source})`,
        });
        notification.onclick = () => {
          window.open(item.link, "_blank");
          notification.close();
        };
      } catch { /* Bildirim hatası akışı durdurmasın. */ }
    }
  }, []);

  useEffect(() => {
    let alive = true;
    let busy = false;
    const cycle = async () => {
      if (busy || document.hidden || refreshBusy.current) return;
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

  const refresh = useCallback(async () => {
    if (refreshBusy.current) return;
    refreshBusy.current = true;
    setRefreshing(true);
    try {
      const result = await post("/api/refresh");
      if (result.ok && result.data.skipped) say("Başka bir çekme sürüyor, birazdan güncellenir");
      else if (result.ok) say(`${result.data.sources} kaynak tarandı · ${result.data.inserted} yeni haber${result.data.failed ? ` · ${result.data.failed} kaynakta hata` : ""}`);
      else say(result.data.error || "Çekme başarısız");
      await loadWidgets();
      await loadRef.current({ quiet: true });
    } finally {
      refreshBusy.current = false;
      setRefreshing(false);
    }
  }, [loadWidgets, say]);

  return { res, setRes, resRef, loading, appending, appendError, err, stale, setStale, widgets, refreshing, nowSec, baseline, load, loadWidgets, refresh };
}
