"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TOPICS } from "@/lib/constants";
import { LIVE } from "@/lib/live";

const NO_PREFS = {
  sources: [],
  favSources: [],
  favTopics: [],
  favCity: "",
  showLive: false,
  showSidebar: true,
  showMarkets: true,
  showClocks: true,
  showWeather: true,
  workspaceMode: "all",
  sideWidth: 0,
  liveCount: LIVE.defaultTiles,
  liveCols: LIVE.defaultCols,
  liveWidth: 0,
  newsHeight: 0,
  liveSlots: [],
};
const BASE_TOPICS = TOPICS.map((topic) => ({ ...topic, custom: false }));

async function api(url, options) {
  try {
    const response = await fetch(url, options);
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) window.location.href = "/login";
    return { ok: response.ok, data };
  } catch {
    return { ok: false, data: {} };
  }
}

export default function useDeskPreferences(say) {
  const [prefs, setPrefs] = useState(null);
  const [profile, setProfile] = useState(null);
  const [topics, setTopics] = useState(BASE_TOPICS);
  const [streams, setStreams] = useState([]);
  const [theme, setTheme] = useState("light");
  const P = prefs || NO_PREFS;
  const writeQueue = useRef(Promise.resolve());
  const initialPatch = useRef({});
  const initialized = useRef(false);

  useEffect(() => {
    let alive = true;
    api("/api/prefs").then((result) => {
      if (!alive) return;
      initialized.current = true;
      const { profile: user, ...saved } = result.ok ? result.data : {};
      setProfile(user || null);
      setPrefs({ ...NO_PREFS, ...saved, ...initialPatch.current });
      initialPatch.current = {};
    });
    return () => { alive = false; };
  }, []);

  const savePrefs = useCallback((patch) => {
    if (!initialized.current) Object.assign(initialPatch.current, patch);
    setPrefs((current) => ({ ...(current || NO_PREFS), ...patch }));
    // Hızlı ardışık etkileşimler aynı alanı sunucuda ters sırada kaydetmesin.
    writeQueue.current = writeQueue.current.then(async () => {
      const result = await api("/api/prefs", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!result.ok) say("Tercih kaydedilemedi");
    });
  }, [say]);

  const toggleIn = (list, value) => list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];

  const loadTopics = useCallback(async () => {
    const result = await api("/api/topics");
    if (result.ok && Array.isArray(result.data)) setTopics(result.data);
  }, []);

  const loadStreams = useCallback(async () => {
    const result = await api("/api/streams");
    if (result.ok && Array.isArray(result.data)) setStreams(result.data);
  }, []);

  useEffect(() => {
    loadTopics();
    loadStreams();
  }, [loadTopics, loadStreams]);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme || "light");
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("hm-theme", next);
    } catch {}
    setTheme(next);
  };

  return { prefs, profile, topics, streams, theme, P, savePrefs, toggleIn, loadTopics, loadStreams, toggleTheme };
}
