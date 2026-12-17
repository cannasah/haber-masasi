// Sabitler: kategoriler, konular, hazır kaynaklar, hava durumu şehirleri.

export const TZ = "Europe/Istanbul";
export const TZ_OFFSET_SEC = 3 * 3600; // Türkiye yıl boyu UTC+3

export const REFRESH_INTERVAL_SEC = 300; // 5 dk
export const MAX_ITEMS = parseInt(process.env.MAX_ITEMS || "8000", 10);
// 0 = kapalı. Haftalık silme için Vercel'de RETENTION_DAYS=7 yap.
export const RETENTION_DAYS = parseInt(process.env.RETENTION_DAYS || "0", 10);

import { CATEGORIES, TOPICS, COUNTRIES } from "./constants.js";
export { CATEGORIES, TOPICS, COUNTRIES };
export const TOPIC_IDS = new Set(TOPICS.map((t) => t.id));
export const CATEGORY_IDS = new Set(CATEGORIES.map((c) => c.id));
export const COUNTRY_IDS = new Set(COUNTRIES.map((c) => c.id));

export const CITIES = [
  { name: "İstanbul", lat: 41.0082, lon: 28.9784, country: "TR" },
  { name: "Ankara", lat: 39.9334, lon: 32.8597, country: "TR" },
  { name: "İzmir", lat: 38.4192, lon: 27.1287, country: "TR" },
  { name: "Bursa", lat: 40.1826, lon: 29.0665, country: "TR" },
  { name: "Antalya", lat: 36.8969, lon: 30.7133, country: "TR" },
  { name: "Çorlu", lat: 41.1592, lon: 27.8, country: "TR" },
  { name: "Tekirdağ", lat: 40.9781, lon: 27.511, country: "TR" },
  { name: "Edirne", lat: 41.6772, lon: 26.5557, country: "TR" },
  { name: "New York", lat: 40.7128, lon: -74.006, country: "US" },
  { name: "Londra", lat: 51.5074, lon: -0.1278, country: "GB" },
  { name: "Berlin", lat: 52.52, lon: 13.405, country: "DE" },
  { name: "Paris", lat: 48.8566, lon: 2.3522, country: "FR" },
  { name: "Moskova", lat: 55.7558, lon: 37.6173, country: "RU" },
  { name: "Dubai", lat: 25.2048, lon: 55.2708, country: "AE" },
  { name: "Tokyo", lat: 35.6762, lon: 139.6503, country: "JP" },
];

// [kategori, ad, adres, konu ("" = otomatik), ülke]
const S = "https://www.sabah.com.tr/rss/";
const BBC = "https://feeds.bbci.co.uk/";
const G = "https://www.theguardian.com/";
const NYT = "https://rss.nytimes.com/services/xml/rss/nyt/";

export const PRESETS = [
  // ---- Yerel ----
  ["yerel", "Sabah – Tekirdağ", S + "tekirdag.xml", "", "TR"],
  ["yerel", "Sabah – Edirne", S + "edirne.xml", "", "TR"],
  ["yerel", "Sabah – Kırklareli", S + "kirklareli.xml", "", "TR"],
  ["yerel", "Sabah – İstanbul", S + "istanbul.xml", "", "TR"],
  ["yerel", "Google Haberler – Çorlu", "https://news.google.com/rss/search?q=%C3%87orlu&hl=tr&gl=TR&ceid=TR:tr", "", "TR"],
  ["yerel", "Google Haberler – Tekirdağ", "https://news.google.com/rss/search?q=Tekirda%C4%9F&hl=tr&gl=TR&ceid=TR:tr", "", "TR"],
  // ---- Ulusal (Sabah RSS sayfasında resmi olarak listelenenler) ----
  ["ulusal", "Sabah – Son Dakika", S + "sondakika.xml", "", "TR"],
  ["ulusal", "Sabah – Gündem", S + "gundem.xml", "", "TR"],
  ["ulusal", "Sabah – Ekonomi", S + "ekonomi.xml", "ekonomi", "TR"],
  ["ulusal", "Sabah – Finans Ekonomi", S + "finansekonomi-haberleri.xml", "ekonomi", "TR"],
  ["ulusal", "Sabah – Kripto Para", S + "finanskripto-para-haberleri.xml", "ekonomi", "TR"],
  ["ulusal", "Sabah – Spor", S + "spor.xml", "spor", "TR"],
  ["ulusal", "Sabah – Sağlık", S + "saglik.xml", "saglik", "TR"],
  ["ulusal", "Sabah – Teknoloji", S + "teknoloji.xml", "teknoloji", "TR"],
  ["ulusal", "Sabah – Eğitim", S + "egitim.xml", "egitim", "TR"],
  ["ulusal", "Sabah – Otomobil", S + "otomobil.xml", "otomotiv", "TR"],
  ["ulusal", "Sabah – Kültür Sanat", S + "kultur-sanat.xml", "kultur", "TR"],
  ["ulusal", "Sabah – Günaydın (magazin)", S + "gunaydin.xml", "eglence", "TR"],
  ["ulusal", "Sabah – Oyun", S + "oyun.xml", "eglence", "TR"],
  ["ulusal", "Sabah – Yaşam", S + "yasam.xml", "yasam", "TR"],
  ["ulusal", "Sabah – Turizm", S + "turizm.xml", "yasam", "TR"],
  // RSS listeleme sitelerinde gördüğüm adresler
  ["ulusal", "Habertürk", "https://www.haberturk.com/rss", "", "TR"],
  ["ulusal", "Star", "https://www.star.com.tr/rss/rss.asp?cid=124", "", "TR"],
  ["ulusal", "Sol Haber", "https://haber.sol.org.tr/rss.xml", "siyaset", "TR"],
  // ---- Yabancı kaynaklar (Ulusal sekmesi, ülke sekmelerinde görünür) ----
  ["ulusal", "Sabah – Dünya", S + "dunya.xml", "", "TR"],
  ["ulusal", "BBC Türkçe", BBC + "turkce/rss.xml", "", "GB"],
  ["ulusal", "BBC – Dünya", BBC + "news/world/rss.xml", "", "GB"],
  ["ulusal", "BBC – Avrupa", BBC + "news/world/europe/rss.xml", "", "GB"],
  ["ulusal", "BBC – ABD ve Kanada", BBC + "news/world/us_and_canada/rss.xml", "", "GB"],
  ["ulusal", "BBC – Politika", BBC + "news/politics/rss.xml", "siyaset", "GB"],
  ["ulusal", "BBC – İş", BBC + "news/business/rss.xml", "ekonomi", "GB"],
  ["ulusal", "BBC – Teknoloji", BBC + "news/technology/rss.xml", "teknoloji", "GB"],
  ["ulusal", "BBC – Bilim ve Çevre", BBC + "news/science_and_environment/rss.xml", "bilim", "GB"],
  ["ulusal", "BBC – Sağlık", BBC + "news/health/rss.xml", "saglik", "GB"],
  ["ulusal", "BBC – Eğlence ve Sanat", BBC + "news/entertainment_and_arts/rss.xml", "eglence", "GB"],
  ["ulusal", "BBC – Spor", BBC + "sport/rss.xml", "spor", "GB"],
  ["ulusal", "Guardian – Dünya", G + "world/rss", "", "GB"],
  ["ulusal", "Guardian – Avrupa", G + "world/europe-news/rss", "", "GB"],
  ["ulusal", "Guardian – Amerika", G + "world/americas/rss", "", "GB"],
  ["ulusal", "Guardian – Politika", G + "politics/rss", "siyaset", "GB"],
  ["ulusal", "Guardian – İş", G + "business/rss", "ekonomi", "GB"],
  ["ulusal", "Guardian – Teknoloji", G + "technology/rss", "teknoloji", "GB"],
  ["ulusal", "Guardian – Bilim", G + "science/rss", "bilim", "GB"],
  ["ulusal", "Guardian – Spor", G + "sport/rss", "spor", "GB"],
  ["ulusal", "Guardian – Kültür", G + "culture/rss", "kultur", "GB"],
  ["ulusal", "NYT – Dünya", NYT + "World.xml", "", "US"],
  ["ulusal", "NYT – Avrupa", NYT + "Europe.xml", "", "US"],
  ["ulusal", "NYT – Politika", NYT + "Politics.xml", "siyaset", "US"],
  ["ulusal", "NYT – İş", NYT + "Business.xml", "ekonomi", "US"],
  ["ulusal", "NYT – Teknoloji", NYT + "Technology.xml", "teknoloji", "US"],
  ["ulusal", "NYT – Bilim", NYT + "Science.xml", "bilim", "US"],
  ["ulusal", "NYT – Sağlık", NYT + "Health.xml", "saglik", "US"],
  ["ulusal", "NYT – Spor", NYT + "Sports.xml", "spor", "US"],
  ["ulusal", "NYT – Sanat", NYT + "Arts.xml", "kultur", "US"],
  ["ulusal", "NPR", "https://feeds.npr.org/1001/rss.xml", "", "US"],
  ["ulusal", "Washington Post – Dünya", "http://feeds.washingtonpost.com/rss/world", "", "US"],
  ["ulusal", "DW (İngilizce)", "https://rss.dw.com/rdf/rss-en-all", "", "DE"],
  ["ulusal", "France 24 (İngilizce)", "https://www.france24.com/en/rss", "", "FR"],
  ["ulusal", "Sky News – Dünya", "https://feeds.skynews.com/feeds/rss/world.xml", "", "GB"],
  ["ulusal", "Al Jazeera (İngilizce)", "https://www.aljazeera.com/xml/rss/all.xml", "", "QA"],
].map(([category, name, url, topic, country]) => ({ category, name, url, topic, country, kind: "rss" }));
