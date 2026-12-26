// Canlı yayın paneli yardımcıları (hem istemcide hem testlerde kullanılır)
export const LIVE = { minW: 320, maxW: 2400, maxTiles: 12, maxCols: 4, defaultTiles: 4, defaultCols: 2 };
export const YT_ORIGIN = "https://www.youtube-nocookie.com";

export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

export const isYt = (s) => s && (s.kind === "video" || s.kind === "channel");

/** Oynatıcı adresi. YouTube için enablejsapi açıktır: ses dışarıdaki düğmelerden yönetilebilsin. */
export function embedSrc(s, origin = "") {
  const q = "autoplay=1&mute=1&playsinline=1&rel=0&enablejsapi=1" + (origin ? "&origin=" + encodeURIComponent(origin) : "");
  if (s.kind === "video") return `${YT_ORIGIN}/embed/${s.ref}?${q}`;
  if (s.kind === "channel") return `${YT_ORIGIN}/embed/live_stream?channel=${s.ref}&${q}`;
  return s.ref;
}

export function ytCommand(func, args = []) {
  return JSON.stringify({ event: "command", func, args });
}

export function sendYt(iframe, func, args = []) {
  try {
    iframe?.contentWindow?.postMessage(ytCommand(func, args), YT_ORIGIN);
    return true;
  } catch {
    return false;
  }
}

export const openUrl = (s) =>
  s.kind === "video" ? `https://www.youtube.com/watch?v=${s.ref}` : s.kind === "channel" ? `https://www.youtube.com/channel/${s.ref}/live` : s.ref;
