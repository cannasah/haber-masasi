import { randomBytes, createHash } from "node:crypto";
import { query, now, getPool, ensureSchema } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";

export { hashPassword, verifyPassword };
const SESSION_IDLE_SECONDS = Math.max(5, Number.parseInt(process.env.SESSION_IDLE_MIN || "30", 10) || 30) * 60;
const SESSION_MAX_SECONDS = Math.max(1, Number.parseInt(process.env.SESSION_MAX_HOURS || "24", 10) || 24) * 3600;

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * One-time migration of the existing environment-based administrator into the users table.
 * It runs only while the table is empty; later logins never overwrite database credentials.
 */
export async function ensureInitialAdmin() {
  await ensureSchema();
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(72839102)");
    const count = await client.query("SELECT COUNT(*)::int AS n FROM users");
    if (count.rows[0].n > 0) {
      await client.query("COMMIT");
      return false;
    }

    const username = String(process.env.ADMIN_USER || "").trim();
    const password = String(process.env.ADMIN_PASS || "");
    if (!username || password.length < 12 || password.length > 1024) {
      throw new Error("İlk yönetici kurulumu için Vercel'de ADMIN_USER ve en az 12 karakterli ADMIN_PASS tanımlanmalı.");
    }

    const role = await client.query("SELECT id FROM roles WHERE key='admin' LIMIT 1");
    if (!role.rowCount) throw new Error("Yönetici rolü bulunamadı.");
    const passwordHash = await hashPassword(password);
    const timestamp = now();
    await client.query(
      `INSERT INTO users(username, display_name, password_hash, role_id, is_active, created_at, updated_at)
       VALUES($1, $1, $2, $3, TRUE, $4, $4)
       ON CONFLICT(username) DO NOTHING`,
      [username, passwordHash, role.rows[0].id, timestamp]
    );
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function findUserForLogin(username) {
  const value = String(username || "").trim();
  if (!value || value.length > 100) return null;
  const result = await query(
    `SELECT id, username, display_name, password_hash, role_id, is_active, must_change_password
       FROM users WHERE username=$1 LIMIT 1`,
    [value]
  );
  return result.rows[0] || null;
}

/** Creates a random opaque token; only its SHA-256 digest is persisted. */
export async function createUserSession(userId, { userAgent = null, ip = null } = {}) {
  const token = randomBytes(32).toString("base64url");
  const timestamp = now();
  const inserted = await query(
    `INSERT INTO sessions(user_id, token_hash, created_at, last_seen_at, expires_at, user_agent, ip)
     SELECT id, $2, $3, $3, $4, $5, $6 FROM users WHERE id=$1 AND is_active=TRUE
     RETURNING id`,
    [userId, hashToken(token), timestamp, timestamp + SESSION_MAX_SECONDS, userAgent, ip]
  );
  if (inserted.rowCount !== 1) throw new Error("Aktif kullanıcı bulunamadı; oturum oluşturulamadı.");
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
