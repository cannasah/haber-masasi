// Sabitler: kategoriler, konular, hazır kaynaklar, hava durumu şehirleri.

export const TZ = "Europe/Istanbul";
export const TZ_OFFSET_SEC = 3 * 3600; // Türkiye yıl boyu UTC+3

export const REFRESH_INTERVAL_SEC = 300; // 5 dk
export const MAX_ITEMS = parseInt(process.env.MAX_ITEMS || "8000", 10);
// 0 = kapalı. Haftalık silme için Vercel'de RETENTION_DAYS=7 yap.
export const RETENTION_DAYS = parseInt(process.env.RETENTION_DAYS || "0", 10);

import { CATEGORIES, TOPICS } from "./constants.js";
export { CATEGORIES, TOPICS };
export const TOPIC_IDS = new Set(TOPICS.map((t) => t.id));
export const CATEGORY_IDS = new Set(CATEGORIES.map((c) => c.id));

export const CITIES = [
  { name: "Çorlu", lat: 41.1592, lon: 27.8 },
  { name: "Tekirdağ", lat: 40.9781, lon: 27.511 },
  { name: "Edirne", lat: 41.6772, lon: 26.5557 },
  { name: "İstanbul", lat: 41.0082, lon: 28.9784 },
  { name: "Ankara", lat: 39.9334, lon: 32.8597 },
  { name: "İzmir", lat: 38.4192, lon: 27.1287 },
];

// [kategori, ad, adres, konu ("" = otomatik)]
const S = "https://www.sabah.com.tr/rss/";
const BBC = "https://feeds.bbci.co.uk/";
const G = "https://www.theguardian.com/";
const NYT = "https://rss.nytimes.com/services/xml/rss/nyt/";

export const PRESETS = [
  // ---- Yerel ----
  ["yerel", "Sabah – Tekirdağ", S + "tekirdag.xml", ""],
  ["yerel", "Sabah – Edirne", S + "edirne.xml", ""],
  ["yerel", "Sabah – Kırklareli", S + "kirklareli.xml", ""],
  ["yerel", "Sabah – İstanbul", S + "istanbul.xml", ""],
  ["yerel", "Google Haberler – Çorlu", "https://news.google.com/rss/search?q=%C3%87orlu&hl=tr&gl=TR&ceid=TR:tr", ""],
  ["yerel", "Google Haberler – Tekirdağ", "https://news.google.com/rss/search?q=Tekirda%C4%9F&hl=tr&gl=TR&ceid=TR:tr", ""],
  // ---- Ulusal (Sabah RSS sayfasında resmi olarak listelenenler) ----
  ["ulusal", "Sabah – Son Dakika", S + "sondakika.xml", ""],
  ["ulusal", "Sabah – Gündem", S + "gundem.xml", ""],
  ["ulusal", "Sabah – Ekonomi", S + "ekonomi.xml", "ekonomi"],
  ["ulusal", "Sabah – Finans Ekonomi", S + "finansekonomi-haberleri.xml", "ekonomi"],
  ["ulusal", "Sabah – Kripto Para", S + "finanskripto-para-haberleri.xml", "ekonomi"],
  ["ulusal", "Sabah – Spor", S + "spor.xml", "spor"],
  ["ulusal", "Sabah – Sağlık", S + "saglik.xml", "saglik"],
  ["ulusal", "Sabah – Teknoloji", S + "teknoloji.xml", "teknoloji"],
  ["ulusal", "Sabah – Eğitim", S + "egitim.xml", "egitim"],
  ["ulusal", "Sabah – Otomobil", S + "otomobil.xml", "otomotiv"],
  ["ulusal", "Sabah – Kültür Sanat", S + "kultur-sanat.xml", "kultur"],
  ["ulusal", "Sabah – Günaydın (magazin)", S + "gunaydin.xml", "eglence"],
  ["ulusal", "Sabah – Oyun", S + "oyun.xml", "eglence"],
  ["ulusal", "Sabah – Yaşam", S + "yasam.xml", "yasam"],
  ["ulusal", "Sabah – Turizm", S + "turizm.xml", "yasam"],
  // RSS listeleme sitelerinde gördüğüm adresler
  ["ulusal", "Habertürk", "https://www.haberturk.com/rss", ""],
  ["ulusal", "Star", "https://www.star.com.tr/rss/rss.asp?cid=124", ""],
  ["ulusal", "Sol Haber", "https://haber.sol.org.tr/rss.xml", "siyaset"],
  // ---- Dünya ----
  ["dunya", "Sabah – Dünya", S + "dunya.xml", ""],
  ["dunya", "BBC Türkçe", BBC + "turkce/rss.xml", ""],
  ["dunya", "BBC – Dünya", BBC + "news/world/rss.xml", ""],
  ["dunya", "BBC – Avrupa", BBC + "news/world/europe/rss.xml", ""],
  ["dunya", "BBC – ABD ve Kanada", BBC + "news/world/us_and_canada/rss.xml", ""],
  ["dunya", "BBC – Politika", BBC + "news/politics/rss.xml", "siyaset"],
  ["dunya", "BBC – İş", BBC + "news/business/rss.xml", "ekonomi"],
  ["dunya", "BBC – Teknoloji", BBC + "news/technology/rss.xml", "teknoloji"],
  ["dunya", "BBC – Bilim ve Çevre", BBC + "news/science_and_environment/rss.xml", "bilim"],
  ["dunya", "BBC – Sağlık", BBC + "news/health/rss.xml", "saglik"],
  ["dunya", "BBC – Eğlence ve Sanat", BBC + "news/entertainment_and_arts/rss.xml", "eglence"],
  ["dunya", "BBC – Spor", BBC + "sport/rss.xml", "spor"],
  ["dunya", "Guardian – Dünya", G + "world/rss", ""],
  ["dunya", "Guardian – Avrupa", G + "world/europe-news/rss", ""],
  ["dunya", "Guardian – Amerika", G + "world/americas/rss", ""],
  ["dunya", "Guardian – Politika", G + "politics/rss", "siyaset"],
  ["dunya", "Guardian – İş", G + "business/rss", "ekonomi"],
  ["dunya", "Guardian – Teknoloji", G + "technology/rss", "teknoloji"],
  ["dunya", "Guardian – Bilim", G + "science/rss", "bilim"],
  ["dunya", "Guardian – Spor", G + "sport/rss", "spor"],
  ["dunya", "Guardian – Kültür", G + "culture/rss", "kultur"],
  ["dunya", "NYT – Dünya", NYT + "World.xml", ""],
  ["dunya", "NYT – Avrupa", NYT + "Europe.xml", ""],
  ["dunya", "NYT – Politika", NYT + "Politics.xml", "siyaset"],
  ["dunya", "NYT – İş", NYT + "Business.xml", "ekonomi"],
  ["dunya", "NYT – Teknoloji", NYT + "Technology.xml", "teknoloji"],
  ["dunya", "NYT – Bilim", NYT + "Science.xml", "bilim"],
  ["dunya", "NYT – Sağlık", NYT + "Health.xml", "saglik"],
  ["dunya", "NYT – Spor", NYT + "Sports.xml", "spor"],
  ["dunya", "NYT – Sanat", NYT + "Arts.xml", "kultur"],
  ["dunya", "NPR", "https://feeds.npr.org/1001/rss.xml", ""],
  ["dunya", "Washington Post – Dünya", "http://feeds.washingtonpost.com/rss/world", ""],
  ["dunya", "DW (İngilizce)", "https://rss.dw.com/rdf/rss-en-all", ""],
  ["dunya", "France 24 (İngilizce)", "https://www.france24.com/en/rss", ""],
  ["dunya", "Sky News – Dünya", "https://feeds.skynews.com/feeds/rss/world.xml", ""],
  ["dunya", "Al Jazeera (İngilizce)", "https://www.aljazeera.com/xml/rss/all.xml", ""],
].map(([category, name, url, topic]) => ({ category, name, url, topic, kind: "rss" }));
