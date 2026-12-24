import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { query, now } from "@/lib/db";

const scrypt = promisify(scryptCallback);
const KEY_LENGTH = 64;
const SESSION_IDLE_SECONDS = Math.max(5, Number.parseInt(process.env.SESSION_IDLE_MIN || "30", 10) || 30) * 60;
const SESSION_MAX_SECONDS = Math.max(1, Number.parseInt(process.env.SESSION_MAX_HOURS || "24", 10) || 24) * 3600;

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

/** Store passwords as scrypt hashes; never store or log plaintext passwords. */
export async function hashPassword(password) {
  if (typeof password !== "string" || password.length < 12 || password.length > 1024) {
    throw new Error("Şifre en az 12, en fazla 1024 karakter olmalı.");
  }
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, KEY_LENGTH, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${salt.toString("hex")}$${Buffer.from(derived).toString("hex")}`;
}

export async function verifyPassword(password, encoded) {
  if (typeof password !== "string" || typeof encoded !== "string") return false;
  const [scheme, saltHex, keyHex] = encoded.split("$");
  if (scheme !== "scrypt" || !/^[a-f0-9]{32}$/i.test(saltHex || "") || !/^[a-f0-9]{128}$/i.test(keyHex || "")) return false;
  const actual = Buffer.from(await scrypt(password, Buffer.from(saltHex, "hex"), KEY_LENGTH, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }));
  const expected = Buffer.from(keyHex, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Creates a random opaque token; only its SHA-256 digest is persisted. */
export async function createUserSession(userId, { userAgent = null, ip = null } = {}) {
  const token = randomBytes(32).toString("base64url");
  const timestamp = now();
  await query(
    `INSERT INTO sessions(user_id, token_hash, created_at, last_seen_at, expires_at, user_agent, ip)
     SELECT id, $2, $3, $3, $4, $5, $6 FROM users WHERE id=$1 AND is_active=TRUE`,
    [userId, hashToken(token), timestamp, timestamp + SESSION_MAX_SECONDS, userAgent, ip]
  );
  return token;
}

/** Returns an active user session or null; idle and absolute expiry are enforced server-side. */
export async function getUserFromSession(token, { touch = true } = {}) {
  if (typeof token !== "string" || token.length < 32 || token.length > 256) return null;
  const timestamp = now();
  const result = await query(
    `SELECT u.id, u.username, u.display_name, u.email, u.role_id, u.must_change_password,
            s.id AS session_id, s.last_seen_at
       FROM sessions s JOIN users u ON u.id=s.user_id
      WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>$2 AND u.is_active=TRUE
      LIMIT 1`,
    [hashToken(token), timestamp]
  );
  const user = result.rows[0];
  if (!user || timestamp - Number(user.last_seen_at) > SESSION_IDLE_SECONDS) {
    if (user) await revokeUserSession(user.session_id);
    return null;
  }
  if (touch && timestamp - Number(user.last_seen_at) >= 120) {
    await query("UPDATE sessions SET last_seen_at=$2 WHERE id=$1 AND revoked_at IS NULL", [user.session_id, timestamp]);
  }
  return user;
}

export async function revokeUserSession(sessionId) {
  await query("UPDATE sessions SET revoked_at=$2 WHERE id=$1 AND revoked_at IS NULL", [sessionId, now()]);
}

export async function revokeAllUserSessions(userId) {
  await query("UPDATE sessions SET revoked_at=$2 WHERE user_id=$1 AND revoked_at IS NULL", [userId, now()]);
}

/** Explicit user-level allow/deny overrides role grants. */
export async function hasPermission(userId, permissionKey) {
  const result = await query(
    `SELECT COALESCE(
       (SELECT up.allowed FROM user_permissions up JOIN permissions p ON p.id=up.permission_id
         WHERE up.user_id=$1 AND p.key=$2),
       EXISTS(SELECT 1 FROM role_permissions rp
               JOIN users u ON u.role_id=rp.role_id
               JOIN permissions p ON p.id=rp.permission_id
              WHERE u.id=$1 AND p.key=$2)
     ) AS allowed
     FROM users WHERE id=$1 AND is_active=TRUE`,
    [userId, permissionKey]
  );
  return result.rows[0]?.allowed === true;
}
