import { query, now } from "./db.js";
import { TOPICS } from "./constants.js";
import { fold } from "./text.js";

/** Hazır konular + kullanıcının eklediği konular */
export async function allTopics() {
  const r = await query("SELECT id, label, keywords FROM topics ORDER BY created_at, label");
  return [
    ...TOPICS.map((t) => ({ ...t, custom: false, keywords: "" })),
    ...r.rows.map((x) => ({ id: x.id, label: x.label, keywords: x.keywords || "", custom: true })),
  ];
}

export async function topicExists(id) {
  if (!id) return false;
  if (TOPICS.some((t) => t.id === id)) return true;
  return (await query("SELECT 1 FROM topics WHERE id=$1", [id])).rowCount > 0;
}

export async function createTopic(labelRaw, keywordsRaw) {
  const label = String(labelRaw || "").trim().replace(/\s+/g, " ");
  if (label.length < 2 || label.length > 30) throw Object.assign(new Error("Konu adı 2-30 harf olmalı"), { status: 400 });
  const all = await allTopics();
  if (all.some((t) => fold(t.label) === fold(label))) throw Object.assign(new Error("Bu adda bir konu zaten var"), { status: 400 });
  const keywords = String(keywordsRaw || "")
    .split(/[,\n]/).map((k) => k.trim()).filter(Boolean).slice(0, 40).join(", ").slice(0, 600);
  const base = "c_" + (fold(label).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24) || "konu");
  let id = base;
  for (let n = 2; all.some((t) => t.id === id); n++) id = base + "_" + n;
  await query("INSERT INTO topics(id,label,keywords,created_at) VALUES($1,$2,$3,$4)", [id, label, keywords, now()]);
  return { id, label, keywords, custom: true };
}
