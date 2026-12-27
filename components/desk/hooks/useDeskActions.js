"use client";

import { useMemo, useRef } from "react";

async function post(url, body) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) window.location.href = "/login";
    return { ok: response.ok, data };
  } catch {
    return { ok: false, data: {} };
  }
}

/** Haber kartlarının eylemlerini sabit referanslarla yönetir. */
export default function useDeskActions({
  setRes, setJustId, load, savePrefs, toggleIn, P, date,
  setOnlySource, setDate, setCountry, setTopic, setOnlyAl,
  resRef, setLb, say, prevDate,
}) {
  const handlersRef = useRef({});
  const marking = useRef(new Set());
  handlersRef.current = {
    reload: () => load({ quiet: true, soft: true }),
    togglePosted: async (item) => {
      if (marking.current.has(item.id)) return;
      marking.current.add(item.id);
      const next = !item.posted_at;
      const timestamp = Math.floor(Date.now() / 1000);
      const patch = (value) => setRes((previous) => ({
        ...previous,
        items: previous.items.map((entry) => entry.id === item.id ? { ...entry, posted_at: value } : entry),
      }));
      patch(next ? timestamp : null);
      setJustId(next ? item.id : null);
      const result = await post("/api/items/posted", { ids: item.ids, posted: next });
      marking.current.delete(item.id);
      if (!result.ok) {
        patch(item.posted_at);
        say("İşaret kaydedilemedi");
        return;
      }
      setTimeout(() => handlersRef.current.reload(), 900);
    },
    favSource: (item) => savePrefs({ favSources: toggleIn(P.favSources, item.source_id) }),
    viewSource: (item) => {
      prevDate.current = date;
      setOnlySource({ id: item.source_id, name: item.source });
      setDate("");
      setCountry("");
      setTopic("");
      setOnlyAl(false);
    },
    openImage: (item) => setLb(resRef.current.items.filter((entry) => entry.image).findIndex((entry) => entry.id === item.id)),
  };

  return useMemo(() => ({
    togglePosted: (item) => handlersRef.current.togglePosted(item),
    favSource: (item) => handlersRef.current.favSource(item),
    viewSource: (item) => handlersRef.current.viewSource(item),
    openImage: (item) => handlersRef.current.openImage(item),
  }), []);
}
