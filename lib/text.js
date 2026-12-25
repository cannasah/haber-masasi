import * as he from "he";

// ---- Yazı normalleştirme ----
const FOLD_MAP = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };

/** Küçült + Türkçe karakterleri ASCII'ye indir: "Çorlu" = "corlu" = "ÇORLU". */
export function fold(s) {
  return String(s || "")
    .replace(/İ/g, "i")
    .replace(/I/g, "ı")
    .toLowerCase()
    .replace(/[çğıöşüâîû]/g, (c) => FOLD_MAP[c]);
}

const TAG_RE = /<[^>]*>/g;
export function clean(text, limit = 280) {
  let t = he.decode(String(text || "").replace(TAG_RE, " "));
  t = t.replace(/\s+/g, " ").trim();
  return t.length > limit ? t.slice(0, limit - 1).trimEnd() + "…" : t;
}

// ---- Konu sınıflandırma ----
const RAW = {
  siyaset:
    "cumhurbaskani,bakan,meclis,tbmm,secim,chp,akp,ak parti,mhp,kanun teklifi,belediye baskani,milletvekili,genel baskan,siyasi,muhalefet,iktidar,president,parliament,election,senate,congress,minister,white house,prime minister,government",
  asayis:
    "gozalti,tutuklandi,operasyon,kaza,yarali,yaralandi,cinayet,yangin,uyusturucu,hirsiz,sorusturma,silahli,olu ,patlama,polis,jandarma,dolandiricilik,kavga,saldiri,arrest,killed,shooting,police,explosion,murder",
  spor: "mac,super lig,galatasaray,fenerbahce,besiktas,trabzonspor,transfer,sampiyonlar ligi,basketbol,voleybol,teknik direktor,futbol,olimpiyat,derbi,hakem,uefa,nba,premier league,football,goal,tennis,formula 1,turnuva",
  ekonomi:
    "dolar,euro,borsa,enflasyon,faiz,merkez bankasi,altin,akaryakit,zam,asgari ucret,ihracat,ekonomi,butce,kripto,bitcoin,sirket,yatirim,inflation,stocks,tariff,economy,market,interest rate,bank,profit,trade",
  hava: "hava durumu,meteoroloji,kar yagisi,firtina,saganak,kuvvetli yagis,sel ,don ,cig,hortum,sicaklik,yagmur,kar yagis,hava sicakligi,weather,snow,rain,forecast",
  saglik:
    "hastane,saglik bakanligi,grip,salgin,asi,kanser,doktor,ameliyat,vaka,hastalik,ilac,hospital,vaccine,outbreak,patients,health,disease",
  bilim:
    "uzay,nasa,bilim insan,arastirma,kesif,gezegen,fosil,bilimsel,arkeolog,teleskop,iklim,genetik,scientists,study finds,researchers,space,planet,species,physics,climate",
  teknoloji:
    "yapay zeka,iphone,android,yazilim,siber,teknoloji,uygulama,chatgpt,robot,telefon,islemci,oyun konsolu,artificial intelligence,cyber,software,startup,tech,chip,openai,google,apple,microsoft",
  eglence:
    "unlu,sarkici,oyuncu,dizi,magazin,konser,film,festival,sinema,survivor,yarisma,celebrity,singer,movie,actor,netflix,album,oyuncu kadrosu,televizyon programi,ask iddiasi,evlilik,ayrilik,kirmizi hali,galada,gise rekori,box office,reality show,streaming platform",
  kultur: "sergi,tiyatro,kitap,muze,edebiyat,sanat,ressam,heykel,opera,tiyatro,museum,exhibition,novel,theatre",
  egitim:
    "okul,universite,ogrenci,ogretmen,meb,yks,lgs,sinav,karne,mezun,yok ,egitim,burs,school,university,students,teachers",
  otomotiv:
    "otomotiv,togg,elektrikli arac,sedan,suv ,yeni model,tesla,motosiklet,lastik,fiyat listesi,car sales,electric vehicle,automaker",
  yasam: "tarif,tatil,turizm,moda,guzellik,astroloji,burc,ramazan,namaz,diyet,seyahat,travel,recipe,lifestyle,gezi rotasi,tatil rotasi,otel,konaklama,ucak bileti,vize,gezilecek yerler,seyahat rehberi,gastronomi rotasi,cruise,holiday,destination,hotel,travel guide",
};
const KW = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [k, v.split(",").map(fold)]));
const ORDER = Object.keys(KW);

// RSS'in kendi <category> etiketlerinden gelen ipuçları
const TAG_MAP = {
  spor: "spor", sport: "spor", sports: "spor", futbol: "spor", basketbol: "spor",
  ekonomi: "ekonomi", economy: "ekonomi", business: "ekonomi", finans: "ekonomi", borsa: "ekonomi",
  saglik: "saglik", health: "saglik",
  teknoloji: "teknoloji", technology: "teknoloji", tech: "teknoloji",
  bilim: "bilim", science: "bilim",
  magazin: "eglence", eglence: "eglence", entertainment: "eglence", sinema: "eglence", televizyon: "eglence",
  kultur: "kultur", "kultur sanat": "kultur", sanat: "kultur", culture: "kultur", arts: "kultur",
  egitim: "egitim", education: "egitim",
  otomobil: "otomotiv", otomotiv: "otomotiv", cars: "otomotiv",
  politika: "siyaset", siyaset: "siyaset", politics: "siyaset",
  yasam: "yasam", life: "yasam", turizm: "yasam", seyahat: "yasam", travel: "yasam",
  "hava durumu": "hava", weather: "hava",
  asayis: "asayis", crime: "asayis", "olay": "asayis",
};

export function tagTopic(tags) {
  for (const t of tags || []) {
    const hit = TAG_MAP[fold(t).trim()];
    if (hit) return hit;
  }
  return null;
}

export function classify(title, summary = "") {
  const t = " " + fold(title) + " ";
  const s = " " + fold(summary) + " ";
  let best = "gundem";
  let score = 0;
  for (const slug of ORDER) {
    let n = 0;
    for (const k of KW[slug]) {
      if (t.includes(k)) n += 2;
      else if (s.includes(k)) n += 1;
    }
    if (n > score) {
      best = slug;
      score = n;
    }
  }
  return score >= 2 ? best : "gundem";
}

const PAID_PROMOTION = [
  /\bsponsorlu\s+(?:icerik|haber|yazi|gonderi)\b/,
  /\b(?:reklam|tanitim)\s+(?:icerigi|haberi|yazisi)\b/,
  /\badvertorial\b/,
  /\bpaid\s+(?:post|content|promotion)\b/,
  /\bsponsored\s+(?:content|post|article)\b/,
  /\bpartner\s+content\b/,
  /\bmarka\s+is\s+birligi\b/,
  /\bucretli\s+ortaklik\b/,
];
const AMERICAN_FOOTBALL = [
  /\bamerikan\s+futbolu\b/,
  /\bamerican\s+football\b/,
  /\bnfl\b/,
  /\bsuper\s+bowl\b/,
  /\bquarterback\b/,
  /\btouchdown\b/,
  /\bgridiron\b/,
];

export function isPaidPromotion(title = "", summary = "") {
  const value = fold(title + " " + summary);
  return PAID_PROMOTION.some((pattern) => pattern.test(value));
}

export function isAmericanFootballNews(title = "", summary = "") {
  const value = fold(title + " " + summary);
  return AMERICAN_FOOTBALL.some((pattern) => pattern.test(value));
}

export function shouldExcludeNews(title = "", summary = "") {
  return isPaidPromotion(title, summary) || isAmericanFootballNews(title, summary);
}

// ---- Benzer haberleri gruplama ----
const STOP = new Set(
  "ve ile icin bir bu da de ki mi olarak sonra kadar gibi daha cok ama ancak the and for with from that this was are has have after over into new says".split(" ")
);

export function toks(title) {
  const words = fold(title).match(/[a-z0-9]+/g) || [];
  const out = new Set();
  // Kelimeleri 5 harfe kesmek farklı sözcükleri aynı token'a dönüştürebilir.
  // Tam sözcük kullanımı yanlış eşleşmeleri azaltır.
  for (const w of words) if (w.length >= 3 && !STOP.has(w)) out.add(w);
  return out;
}

/** Başlıkları yüksek güvenle benzeyen haberleri tek kartta toplar. rows: yeniden eskiye sıralı. */
const MAX_OTHERS = 12;
const MAX_CLUSTER_AGE_SEC = 36 * 3600;
const MIN_SHARED_TOKENS = 3;
const MIN_JACCARD = 0.48;
const MIN_CONTAINMENT = 0.7;

export function cluster(rows) {
  const leads = [];
  const index = new Map(); // tam token -> aday lead indeksleri
  for (const r of rows) {
    const t = toks(r.title);
    let placed = false;
    if (t.size >= MIN_SHARED_TOKENS) {
      const cand = new Map();
      for (const tok of t) {
        for (const li of index.get(tok) || []) cand.set(li, (cand.get(li) || 0) + 1);
      }

      // Birden fazla olası grup varsa en yüksek benzerlikli olanı seç.
      const matches = [];
      for (const [li, inter] of cand) {
        const lead = leads[li];
        if (inter < MIN_SHARED_TOKENS) continue;
        if (Math.abs(lead.published - r.published) > MAX_CLUSTER_AGE_SEC) continue;
        // Konu sınıfları farklıysa aynı olay varsayma.
        if (lead.topic && r.topic && lead.topic !== r.topic) continue;
        const union = t.size + lead._t.size - inter;
        const jaccard = inter / union;
        const containment = inter / Math.min(t.size, lead._t.size);
        if (jaccard < MIN_JACCARD || containment < MIN_CONTAINMENT) continue;
        matches.push({ li, score: jaccard + containment * 0.25 });
      }
      matches.sort((a, b) => b.score - a.score);
      if (matches.length) {
        const lead = leads[matches[0].li];
        lead.memberIds.push(r.id);
        if (!lead.srcIds.includes(r.source_id)) lead.srcIds.push(r.source_id);
        lead.maxPosted = Math.max(lead.maxPosted, r.posted_at || 0);
        if (lead.others.length < MAX_OTHERS) {
          lead.others.push({
            id: r.id, source_id: r.source_id, source: r.source, title: r.title, link: r.link, published: r.published,
            posted_at: r.posted_at,
          });
        } else lead.extra++;
        if (!lead.image && r.image) lead.image = r.image;
        if (r.alert?.length) lead.alert = [...new Set([...(lead.alert || []), ...r.alert])];
        placed = true;
      }
    }
    if (!placed) {
      r._t = t;
      r.others = [];
      r.extra = 0;
      r.memberIds = [r.id];
      r.srcIds = [r.source_id];
      r.maxPosted = r.posted_at || 0;
      const li = leads.push(r) - 1;
      for (const tok of t) {
        if (!index.has(tok)) index.set(tok, []);
        index.get(tok).push(li);
      }
    }
  }
  for (const l of leads) delete l._t;
  return leads;
}

/** Kullanıcının eklediği konular: [{id, keywords:"a, b"}] -> eşleşen konu id'si ya da null */
export function prepareCustom(rows) {
  return (rows || []).map((r) => ({
    id: r.id,
    kws: String(r.keywords || "").split(",").map((k) => fold(k).trim()).filter((k) => k.length >= 2),
  }));
}
export function matchCustom(title, summary, custom) {
  if (!custom?.length) return null;
  const t = " " + fold(title + " " + summary) + " ";
  for (const c of custom) for (const k of c.kws) if (t.includes(k)) return c.id;
  return null;
}
