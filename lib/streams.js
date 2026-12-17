// YouTube (video, kanal, @kullanıcıadı) ve genel gömme adreslerini tanır.
const ID = /^[\w-]{11}$/;
const CH = /^UC[\w-]{22}$/;
const BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

async function ytPage(path) {
  const res = await fetch("https://www.youtube.com" + path, {
    headers: { "User-Agent": BROWSER_UA, "Accept-Language": "tr-TR,tr;q=0.9", Cookie: "CONSENT=YES+1; SOCS=CAI" },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error("YouTube sayfası açılamadı (HTTP " + res.status + ")");
  return res.text();
}

async function resolveChannel(path) {
  let html;
  try {
    html = await ytPage(path);
  } catch {
    throw new Error("Kanal bilgisi alınamadı. Kanalın youtube.com/channel/UC… adresini ya da canlı yayının video linkini yapıştır.");
  }
  const m =
    html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/) ||
    html.match(/"channelId":"(UC[\w-]{22})"/) ||
    html.match(/"externalId":"(UC[\w-]{22})"/);
  if (!m) throw new Error("Kanal bulunamadı. Kanalın youtube.com/channel/UC… adresini ya da canlı yayının video linkini yapıştır.");
  const title = (html.match(/<meta property="og:title" content="([^"]+)"/) || [])[1] || "";
  return { id: m[1], title: title.replace(/&amp;/g, "&") };
}

export async function resolveStream(input, nameHint = "") {
  const raw = String(input || "").trim();
  if (!raw) throw new Error("Bir adres yaz");
  let kind;
  let ref;
  let name = nameHint.trim();

  if (ID.test(raw)) {
    kind = "video";
    ref = raw;
  } else {
    let url;
    try {
      url = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
    } catch {
      throw new Error("Geçerli bir adres yaz");
    }
    const host = url.hostname.replace(/^(www|m)\./, "");
    const parts = url.pathname.split("/").filter(Boolean);
    if (host === "youtu.be") {
      if (ID.test(parts[0] || "")) [kind, ref] = ["video", parts[0]];
    } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      const v = url.searchParams.get("v");
      if (v && ID.test(v)) [kind, ref] = ["video", v];
      else if (["live", "embed", "shorts", "v"].includes(parts[0]) && ID.test(parts[1] || "")) [kind, ref] = ["video", parts[1]];
      else if (parts[0] === "embed" && parts[1] === "live_stream" && CH.test(url.searchParams.get("channel") || "")) [kind, ref] = ["channel", url.searchParams.get("channel")];
      else if (parts[0] === "channel" && CH.test(parts[1] || "")) [kind, ref] = ["channel", parts[1]];
      else if ((parts[0] || "").startsWith("@") || ["c", "user"].includes(parts[0])) {
        const path = "/" + (parts[0].startsWith("@") ? parts[0] : parts[0] + "/" + (parts[1] || ""));
        const ch = await resolveChannel(path);
        [kind, ref] = ["channel", ch.id];
        if (!name) name = ch.title;
      }
      if (!kind) throw new Error("Bu YouTube adresinden yayın çıkarılamadı. Canlı yayının video linkini ya da kanal adresini dene.");
    } else if (url.protocol === "https:" && url.hostname.includes(".")) {
      kind = "embed";
      ref = url.toString();
      if (!name) name = host;
    } else {
      throw new Error("Geçerli bir https adresi (ya da YouTube linki) yaz");
    }
  }

  if (kind === "video" && !name) {
    try {
      const r = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent("https://www.youtube.com/watch?v=" + ref)}&format=json`, { signal: AbortSignal.timeout(6000) });
      if (r.ok) name = (await r.json()).title || "";
    } catch {}
  }
  return { kind, ref, name: (name || (kind === "channel" ? "YouTube kanalı" : kind === "video" ? "YouTube yayını" : "Yayın")).slice(0, 80) };
}
