// Oturum çerezi: "<oluşturma zamanı>.<hmac>". Web Crypto kullanır (middleware + route'larda çalışır).
// Çerezin süresi yoktur (tarayıcı kapanınca silinir) ve boşta kalma süresi dolunca geçersiz olur.
export const COOKIE = "hm_session";

const enc = new TextEncoder();
const idleSec = () => (parseInt(process.env.SESSION_IDLE_MIN || "30", 10) || 30) * 60;

export function authConfigured() {
  return Boolean(process.env.ADMIN_USER && process.env.ADMIN_PASS && process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32);
}

async function hmacHex(message) {
  const base = process.env.SESSION_SECRET;
  const keyData = await crypto.subtle.digest("SHA-256", enc.encode("hm-session:" + base));
  const key = await crypto.subtle.importKey("raw", keyData, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function createSession() {
  const iat = Math.floor(Date.now() / 1000);
  return `${iat}.${await hmacHex("v2." + iat)}`;
}

/** Geçerliyse oluşturma zamanını (saniye), değilse 0 döner. */
export async function verifySession(token) {
  if (!token || !authConfigured()) return 0;
  const [iat, sig] = String(token).split(".");
  if (!iat || !sig || !/^\d+$/.test(iat)) return 0;
  const n = parseInt(iat, 10);
  const now = Math.floor(Date.now() / 1000);
  if (now - n > idleSec() || n > now + 60) return 0;
  return safeEqual(sig, await hmacHex("v2." + iat)) ? n : 0;
}

export function checkCredentials(user, pass) {
  if (!authConfigured()) return false;
  const a = safeEqual(String(user || ""), process.env.ADMIN_USER);
  const b = safeEqual(String(pass || ""), process.env.ADMIN_PASS);
  return a && b;
}
