import { XMLParser } from "fast-xml-parser";
import * as he from "he";
import { clean, classify, tagTopic, matchCustom, shouldExcludeNews } from "./text.js";
import { query, now } from "./db.js";

const UA = "Mozilla/5.0 (compatible; HaberMasasi/1.0; +https://vercel.com)";
const ARRAYS = new Set(["item", "entry", "category", "media:content", "media:thumbnail", "enclosure", "link"]);

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  processEntities: true,
  htmlEntities: true,
  isArray: (name) => ARRAYS.has(name),
});

const arr = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
function text(v) {
  if (v == null) return "";
  if (Array.isArray(v)) return text(v[0]);
  if (typeof v === "object") return text(v["#text"]);
  return String(v);
}

function decodeBody(buf, contentType) {
  const head = Buffer.from(buf.slice(0, 300)).toString("latin1");
  let label = (head.match(/encoding=["']([^"']+)["']/i) || [])[1] || (contentType?.match(/charset=([^;]+)/i) || [])[1] || "utf-8";
  label = label.trim().toLowerCase();
  try {
    return new TextDecoder(label).decode(buf);
  } catch {
    return new TextDecoder("utf-8").decode(buf);
  }
}

export async function httpGet(url, { etag, modified, timeout = 9000, accept, headers = {} } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": UA,
        Accept: accept || "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.5",
        ...(etag ? { "If-None-Match": etag } : {}),
        ...(modified ? { "If-Modified-Since": modified } : {}),
        ...headers,
      },
      signal: ctrl.signal,
      redirect: "follow",
      cache: "no-store",
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

function pickLink(e) {
  for (const l of arr(e.link)) {
    if (typeof l === "string") {
      if (l) return l;
    } else if (l && typeof l === "object") {
      const rel = l["@_rel"];
      if (l["@_href"] && (!rel || rel === "alternate")) return l["@_href"];
      if (l["#text"]) return l["#text"];
    }
  }
  const g = e.guid;
  const gt = text(g);
  if (/^https?:\/\//.test(gt)) return gt;
  return "";
}

const IMG_RE = /<img[^>]+src=["']([^"']+)["']/i;

function absUrl(u, base) {
  if (!u) return "";
  u = he.decode(String(u).trim());
  if (u.startsWith("//")) return "https:" + u;
  try {
    return new URL(u, base || undefined).toString();
  } catch {
    return "";
  }
}

function pickImage(e, link) {
  for (const m of [...arr(e["media:thumbnail"]), ...arr(e["media:content"]), ...arr(e["media:group"]?.["media:content"]), ...arr(e["media:group"]?.["media:thumbnail"])]) {
    const url = m?.["@_url"];
    const type = m?.["@_type"] || "";
    const medium = m?.["@_medium"] || "";
    if (url && (!type || type.startsWith("image")) && (!medium || medium === "image")) return absUrl(url, link);
  }
  for (const en of arr(e.enclosure)) {
    const url = en?.["@_url"];
    const type = en?.["@_type"] || "";
    if (url && (type.startsWith("image") || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(url))) return absUrl(url, link);
  }
  for (const l of arr(e.link)) {
    if (l && typeof l === "object" && l["@_rel"] === "enclosure" && (l["@_type"] || "").startsWith("image")) return absUrl(l["@_href"], link);
  }
  for (const k of ["image", "img", "resim", "thumbnail"]) {
    const v = text(e[k]) || e[k]?.["@_url"];
    if (v && /^(https?:)?\/\//.test(v)) return absUrl(v, link);
  }
  const body = text(e["content:encoded"]) + text(e.content) + text(e.description) + text(e.summary);
  const m = body.match(IMG_RE);
  return m ? absUrl(m[1], link) : "";
}

export function parseFeed(xml) {
  const doc = parser.parse(xml);
  let entries = [];
  if (doc.rss) {
    const ch = arr(doc.rss.channel)[0] || {};
    entries = arr(ch.item);
  } else if (doc.feed) {
    entries = arr(doc.feed.entry);
  } else if (doc["rdf:RDF"]) {
    entries = arr(doc["rdf:RDF"].item);
  } else {
    throw new Error("Geçerli bir RSS/Atom feed değil");
  }
  const out = [];
  for (const e of entries.slice(0, 100)) {
    const title = clean(text(e.title), 300);
    if (!title) continue;
    const link = pickLink(e);
    const dateRaw = text(e.pubDate) || text(e["dc:date"]) || text(e.published) || text(e.updated) || text(e["a10:updated"]);
    const t = dateRaw ? Date.parse(dateRaw) : NaN;
    const summaryRaw = text(e.description) || text(e.summary) || text(e["content:encoded"]) || text(e.content);
    out.push({
      guid: text(e.guid) || text(e.id) || link || title,
      title,
      link,
      summary: clean(summaryRaw),
      image: pickImage(e, link),
      published: Number.isNaN(t) ? null : Math.floor(t / 1000),
      tags: arr(e.category).map((c) => (typeof c === "string" ? c : text(c?.["@_term"]) || text(c))).filter(Boolean),
    });
  }
  return out;
}

// ---------- X (Twitter) ----------
const X_API = process.env.X_API_BASE || "https://api.x.com";

async function xGet(path) {
  const res = await httpGet(X_API + path, {
    accept: "application/json",
    headers: { Authorization: "Bearer " + process.env.X_BEARER_TOKEN },
    timeout: 9000,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = body?.detail || body?.title || body?.errors?.[0]?.message || "";
    throw new Error(`X API ${res.status}${msg ? ": " + msg : ""}`);
  }
  return body;
}

async function fetchXViaApi(src, handle) {
  const meta = src.meta ? JSON.parse(src.meta) : {};
  if (!meta.userId) {
    const u = await xGet(`/2/users/by/username/${encodeURIComponent(handle)}`);
    if (!u.data?.id) throw new Error("X hesabı bulunamadı: @" + handle);
    meta.userId = u.data.id;
  }
  const p = new URLSearchParams({
    max_results: meta.sinceId ? "20" : "10", // ilk çekimde az getir (maliyet)
    exclude: "retweets,replies",
    "tweet.fields": "created_at,attachments",
    expansions: "attachments.media_keys",
    "media.fields": "url,preview_image_url,type",
  });
  if (meta.sinceId) p.set("since_id", meta.sinceId);
  const r = await xGet(`/2/users/${meta.userId}/tweets?${p}`);
  const media = new Map((r.includes?.media || []).map((m) => [m.media_key, m]));
  const items = (r.data || []).map((t) => {
    const mk = t.attachments?.media_keys?.[0];
    const m = mk ? media.get(mk) : null;
    const plain = he.decode(t.text || "").replace(/https:\/\/t\.co\/\S+/g, "").replace(/\s+/g, " ").trim();
    return {
      guid: "x:" + t.id,
      title: clean(plain || t.text, 300),
      link: `https://x.com/${handle}/status/${t.id}`,
      summary: clean(plain, 500),
      image: m?.url || m?.preview_image_url || "",
      published: t.created_at ? Math.floor(Date.parse(t.created_at) / 1000) : null,
      tags: [],
    };
  });
  const newest = (r.data || []).map((t) => BigInt(t.id)).sort((a, b) => (a > b ? -1 : 1))[0];
  if (newest) meta.sinceId = newest.toString();
  return { items, meta: JSON.stringify(meta) };
}

async function fetchXViaTemplate(handle) {
  const url = process.env.X_RSS_TEMPLATE.replace("{user}", encodeURIComponent(handle));
  const res = await httpGet(url);
  if (!res.ok) throw new Error(`X köprüsü HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  return { items: parseFeed(decodeBody(buf, res.headers.get("content-type"))), meta: null };
}

// ---------- Bir kaynağı çek ----------
/** Dönüş: { inserted: [{id,title,link,summary,published}], notModified } */
export async function fetchSource(src, custom = []) {
  const t = now();
  let items = [];
  let etag = null;
  let modified = null;
  let meta = src.meta;

  if (src.kind === "x") {
    const handle = src.url.replace(/^x:/, "");
    if (process.env.X_BEARER_TOKEN) {
      const r = await fetchXViaApi(src, handle);
      items = r.items;
      meta = r.meta;
    } else if (process.env.X_RSS_TEMPLATE) {
      items = (await fetchXViaTemplate(handle)).items;
    } else {
      throw new Error("X sağlayıcısı ayarlı değil. README → «X hesapları» bölümüne bak (X_BEARER_TOKEN ya da X_RSS_TEMPLATE).");
    }
  } else {
    const res = await httpGet(src.url, { etag: src.etag, modified: src.modified });
    if (res.status === 304) {
      await query("UPDATE sources SET last_ok=$1, last_error=NULL WHERE id=$2", [t, src.id]);
      return { inserted: [], notModified: true };
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 6_000_000) throw new Error("Feed çok büyük");
    items = parseFeed(decodeBody(buf, res.headers.get("content-type")));
    etag = res.headers.get("etag");
    modified = res.headers.get("last-modified");
  }

  const rows = items.filter((it) => !shouldExcludeNews(it.title, [it.summary, ...(it.tags || [])].join(" "))).map((it) => {
    const pub = it.published ? Math.min(it.published, t) : t;
    const detected = classify(it.title, it.summary);
    const topic = matchCustom(it.title, it.summary, custom)
      || (detected !== "gundem" ? detected : src.topic || tagTopic(it.tags) || detected);
    return {
      uid: `${src.id}|${it.guid}`.slice(0, 400),
      title: it.title,
      link: it.link || "",
      summary: it.summary || "",
      image: it.image || "",
      topic,
      pub,
    };
  });

  let inserted = [];
  if (rows.length) {
    const r = await query(
      `INSERT INTO items(source_id,uid,title,link,summary,image,topic,published,fetched)
       SELECT $1::int, * FROM unnest($2::text[],$3::text[],$4::text[],$5::text[],$6::text[],$7::text[],$8::bigint[],$9::bigint[])
       ON CONFLICT (uid) DO NOTHING
       RETURNING id, title, link, summary, published`,
      [
        src.id,
        rows.map((x) => x.uid),
        rows.map((x) => x.title),
        rows.map((x) => x.link),
        rows.map((x) => x.summary),
        rows.map((x) => x.image),
        rows.map((x) => x.topic),
        rows.map((x) => x.pub),
        rows.map(() => t),
      ]
    );
    inserted = r.rows;
  }
  await query("UPDATE sources SET etag=$1, modified=$2, meta=$3, last_ok=$4, last_error=NULL WHERE id=$5", [etag, modified, meta, t, src.id]);
  return { inserted, notModified: false };
}

// ---------- Fotoğrafı olmayan haberler için og:image ----------
const SKIP_HOSTS = /(^|\.)(news\.google\.com|x\.com|twitter\.com)$/i;
const OG_RES = [
  /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]*content=["']([^"']+)["']/i,
  /<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:image(?::secure_url)?["']/i,
  /<meta[^>]+name=["']twitter:image(?::src)?["'][^>]*content=["']([^"']+)["']/i,
  /<meta[^>]+content=["']([^"']+)["'][^>]*name=["']twitter:image(?::src)?["']/i,
];

async function fetchOgImage(link) {
  const res = await httpGet(link, { timeout: 6000, accept: "text/html,*/*;q=0.5" });
  if (!res.ok) return "";
  const reader = res.body.getReader();
  let html = "";
  let size = 0;
  const dec = new TextDecoder("utf-8");
  while (size < 160_000) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    html += dec.decode(value, { stream: true });
    if (/<\/head>/i.test(html)) break;
  }
  reader.cancel().catch(() => {});
  for (const re of OG_RES) {
    const m = html.match(re);
    if (m) return absUrl(m[1], link);
  }
  return "";
}

export async function enrichImages(limit, deadline) {
  const t = now();
  const r = await query(
    `SELECT id, link FROM items WHERE image='' AND og_tried=FALSE AND link LIKE 'http%' AND published > $1
     ORDER BY published DESC LIMIT $2`,
    [t - 3 * 86400, limit]
  );
  let done = 0;
  const queue = [...r.rows];
  async function worker() {
    while (queue.length && Date.now() < deadline) {
      const row = queue.shift();
      let img = "";
      try {
        const host = new URL(row.link).hostname;
        if (!SKIP_HOSTS.test(host)) img = await fetchOgImage(row.link);
      } catch {}
      await query("UPDATE items SET image=$1, og_tried=TRUE WHERE id=$2", [img, row.id]);
      if (img) done++;
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  return done;
}
