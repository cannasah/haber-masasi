import { COOKIE } from "@/lib/auth";
import { getUserFromSession, hasPermission, hashPassword, revokeAllUserSessions } from "@/lib/user-auth";
import { query, getPool, now } from "@/lib/db";
import { json, wrap } from "@/lib/api";

async function actor(req, permission) {
  const token = req.cookies?.get(COOKIE)?.value;
  const user = await getUserFromSession(token);
  if (!user) return { error: json({ error: "Giriş gerekli." }, 401) };
  if (!(await hasPermission(user.id, permission))) return { error: json({ error: "Bu işlem için yetkin yok." }, 403) };
  return { user };
}

export const GET = wrap(async (req) => {
  const auth = await actor(req, "users.view");
  if (auth.error) return auth.error;
  const [users, roles] = await Promise.all([
    query(`SELECT u.id, u.username, u.display_name, u.email, u.is_active, u.must_change_password,
                  u.created_at, u.last_login_at,
                  CASE WHEN r.key='reporter' THEN 'viewer' ELSE r.key END AS role_key,
                  CASE WHEN r.key='reporter' THEN 'Görüntüleyici' ELSE r.name END AS role_name
             FROM users u JOIN roles r ON r.id=u.role_id ORDER BY u.created_at DESC, u.id DESC`),
    query("SELECT key, name, description FROM roles WHERE key <> 'reporter' ORDER BY CASE key WHEN 'admin' THEN 1 WHEN 'editor' THEN 2 ELSE 3 END"),
  ]);
  return json({ users: users.rows, roles: roles.rows, currentUserId: auth.user.id });
});

export const POST = wrap(async (req) => {
  const auth = await actor(req, "users.manage");
  if (auth.error) return auth.error;
  const body = await req.json().catch(() => ({}));
  const username = String(body.username || "").trim();
  const displayName = String(body.displayName || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  const roleKey = String(body.role || "viewer");
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) return json({ error: "Kullanıcı adı 3–40 karakter olmalı; harf, rakam, nokta, tire ve alt çizgi kullanılabilir." }, 400);
  if (!displayName || displayName.length > 100) return json({ error: "Ad soyad zorunlu ve en fazla 100 karakter olmalı." }, 400);
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return json({ error: "E-posta adresi geçerli değil." }, 400);
  if (password.length < 12 || password.length > 1024) return json({ error: "İlk şifre en az 12 karakter olmalı." }, 400);
  const role = await query("SELECT id FROM roles WHERE key=$1 AND key <> 'reporter'", [roleKey]);
  if (!role.rowCount) return json({ error: "Geçersiz rol." }, 400);
  const passwordHash = await hashPassword(password);
  try {
    const result = await query(
      `INSERT INTO users(username, display_name, email, password_hash, role_id, is_active, must_change_password, created_at, updated_at)
       VALUES($1,$2,$3,$4,$5,TRUE,FALSE,$6,$6)
       RETURNING id, username, display_name, email, is_active`,
      [username, displayName, email || null, passwordHash, role.rows[0].id, now()]
    );
    return json({ user: result.rows[0] }, 201);
  } catch (error) {
    if (error?.code === "23505") return json({ error: "Bu kullanıcı adı zaten kullanılıyor." }, 409);
    throw error;
  }
});

export const PATCH = wrap(async (req) => {
  const auth = await actor(req, "users.manage");
  if (auth.error) return auth.error;
  const body = await req.json().catch(() => ({}));
  const id = Number(body.id);
  if (!Number.isSafeInteger(id) || id < 1) return json({ error: "Geçersiz kullanıcı." }, 400);
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(72839103)");
    const target = await client.query(
      `SELECT u.id,u.is_active,r.key AS role_key FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=$1 FOR UPDATE`,
      [id]
    );
    if (!target.rowCount) { await client.query("ROLLBACK"); return json({ error: "Kullanıcı bulunamadı." }, 404); }
    const current = target.rows[0];
    let nextRole = current.role_key;
    let nextActive = current.is_active;
    if (body.role !== undefined) {
      const role = await client.query("SELECT id,key FROM roles WHERE key=$1 AND key <> 'reporter'", [String(body.role)]);
      if (!role.rowCount) { await client.query("ROLLBACK"); return json({ error: "Geçersiz rol." }, 400); }
      nextRole = role.rows[0].key;
      await client.query("UPDATE users SET role_id=$2,updated_at=$3 WHERE id=$1", [id, role.rows[0].id, now()]);
    }
    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") { await client.query("ROLLBACK"); return json({ error: "Geçersiz hesap durumu." }, 400); }
      nextActive = body.isActive;
      await client.query("UPDATE users SET is_active=$2,updated_at=$3 WHERE id=$1", [id, nextActive, now()]);
    }
    const wasAdmin = current.role_key === "admin" && current.is_active;
    const remainsAdmin = nextRole === "admin" && nextActive;
    if (wasAdmin && !remainsAdmin) {
      const count = await client.query(
        `SELECT COUNT(*)::int AS n FROM users u JOIN roles r ON r.id=u.role_id
          WHERE r.key='admin' AND u.is_active=TRUE AND u.id<>$1`,
        [id]
      );
      if (count.rows[0].n < 1) {
        await client.query("ROLLBACK");
        return json({ error: "Sistemde en az bir aktif yönetici kalmalı." }, 409);
      }
    }
    await client.query("COMMIT");
    if (!nextActive) await revokeAllUserSessions(id);
    return json({ ok: true });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
});


export const DELETE = wrap(async (req) => {
  const auth = await actor(req, "users.manage");
  if (auth.error) return auth.error;
  const body = await req.json().catch(() => ({}));
  const id = Number(body.id);
  if (!Number.isSafeInteger(id) || id < 1) return json({ error: "Geçersiz kullanıcı." }, 400);
  if (id === auth.user.id) return json({ error: "Kendi hesabını silemezsin." }, 409);

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(72839103)");
    const target = await client.query(
      `SELECT u.id,u.is_active,r.key AS role_key
         FROM users u JOIN roles r ON r.id=u.role_id
        WHERE u.id=$1 FOR UPDATE`,
      [id]
    );
    if (!target.rowCount) {
      await client.query("ROLLBACK");
      return json({ error: "Kullanıcı bulunamadı." }, 404);
    }
    const current = target.rows[0];
    if (current.role_key === "admin" && current.is_active) {
      const count = await client.query(
        `SELECT COUNT(*)::int AS n FROM users u JOIN roles r ON r.id=u.role_id
          WHERE r.key='admin' AND u.is_active=TRUE AND u.id<>$1`,
        [id]
      );
      if (count.rows[0].n < 1) {
        await client.query("ROLLBACK");
        return json({ error: "Sistemde en az bir aktif yönetici kalmalı; bu kullanıcı silinemez." }, 409);
      }
    }
    await client.query("DELETE FROM users WHERE id=$1", [id]);
    await client.query("COMMIT");
    return json({ ok: true });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    if (error?.code === "23503") {
      return json({ error: "Bu kullanıcı başka kayıtlarla ilişkili. Veri bütünlüğünü korumak için silinemedi; hesabı pasifleştirebilirsin." }, 409);
    }
    throw error;
  } finally {
    client.release();
  }
});
