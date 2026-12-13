// Oturum çerezi: "<bitiş>.<hmac>" biçiminde. Web Crypto kullanır (middleware + route'larda çalışır).
export const COOKIE = "hm_session";
export const SESSION_SEC = 30 * 24 * 3600;

const enc = new TextEncoder();

export function authConfigured() {
  return Boolean(process.env.ADMIN_USER && process.env.ADMIN_PASS);
}

async function hmacHex(message) {
  const base = process.env.SESSION_SECRET || `${process.env.ADMIN_USER}:${process.env.ADMIN_PASS}`;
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
  const exp = Math.floor(Date.now() / 1000) + SESSION_SEC;
  return `${exp}.${await hmacHex("v1." + exp)}`;
}

export async function verifySession(token) {
  if (!token || !authConfigured()) return false;
  const [exp, sig] = String(token).split(".");
  if (!exp || !sig || !/^\d+$/.test(exp)) return false;
  if (parseInt(exp, 10) < Math.floor(Date.now() / 1000)) return false;
  return safeEqual(sig, await hmacHex("v1." + exp));
}

export function checkCredentials(user, pass) {
  if (!authConfigured()) return false;
  const a = safeEqual(String(user || ""), process.env.ADMIN_USER);
  const b = safeEqual(String(pass || ""), process.env.ADMIN_PASS);
  return a && b;
}
