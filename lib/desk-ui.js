// İstemci tarafı haber listesi ve pencere düzeni için saf yardımcılar.
export function mergeNewsPage(previous, incoming) {
  const seen = new Set(previous.map((item) => item.id));
  const items = [...previous];
  for (const item of incoming) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    items.push(item);
  }
  return items;
}

export function workspaceLimits(width, gap, { hasLive, hasSide, sideWidth = 0 }) {
  const feedMin = 320;
  const liveMin = 320;
  const sideMin = 250;
  return {
    liveMax: Math.max(liveMin, Math.min(2400, width - feedMin - gap - (hasSide ? sideWidth + gap : 0))),
    sideMax: Math.max(sideMin, Math.min(680, width - feedMin - gap - (hasLive ? liveMin + gap : 0))),
  };
}
