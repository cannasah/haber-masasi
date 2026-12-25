import pg from "pg";
import { PRESETS } from "./config.js";

// BIGINT / COUNT sonuçlarını string yerine sayı olarak al (epoch saniyeleri güvenle sığar).
pg.types.setTypeParser(20, (v) => parseInt(v, 10));

const g = globalThis;
g.__hm = g.__hm || { pool: null, schema: null };

function connString() {
const raw = process.env.SUPABASE_DATABASE_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL;

  if (!raw) throw new Error("DATABASE_URL ayarlı değil (README: Veritabanı bölümü).");
  try {
    const u = new URL(raw);
    u.searchParams.delete("channel_binding");
    return u.toString();
  } catch {
    return raw;
  }
}

export function getPool() {
  if (!g.__hm.pool) {
    g.__hm.pool = new pg.Pool({
      connectionString: connString(),
      max: 1,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 8000,
    });
    g.__hm.pool.on("error", () => {});
  }
  return g.__hm.pool;
}

const DDL = `
CREATE TABLE IF NOT EXISTS sources(
  id SERIAL PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'rss', category TEXT NOT NULL DEFAULT 'ulusal', topic TEXT, country TEXT,
  etag TEXT, modified TEXT, meta TEXT, last_ok BIGINT, last_error TEXT,
  created_at BIGINT NOT NULL DEFAULT 0, version BIGINT NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS items(
  id BIGSERIAL PRIMARY KEY, source_id INT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  uid TEXT NOT NULL UNIQUE, title TEXT NOT NULL, link TEXT, summary TEXT DEFAULT '', image TEXT DEFAULT '',
  topic TEXT, published BIGINT NOT NULL, fetched BIGINT NOT NULL,
  posted_at BIGINT, og_tried BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS ix_items_pub ON items(published DESC);
CREATE INDEX IF NOT EXISTS ix_items_src ON items(source_id);
CREATE INDEX IF NOT EXISTS ix_items_fetched ON items(fetched);
CREATE TABLE IF NOT EXISTS topics(id TEXT PRIMARY KEY, label TEXT NOT NULL, keywords TEXT NOT NULL DEFAULT '', created_at BIGINT NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS streams(id SERIAL PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL UNIQUE, created_at BIGINT NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS alerts(id SERIAL PRIMARY KEY, keyword TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS kv(key TEXT PRIMARY KEY, value JSONB NOT NULL, updated_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS market_ticks(
  ts BIGINT PRIMARY KEY, usd_try DOUBLE PRECISION, eur_try DOUBLE PRECISION,
  btc_usd DOUBLE PRECISION, btc_try DOUBLE PRECISION
);
CREATE TABLE IF NOT EXISTS login_attempts(id BIGSERIAL PRIMARY KEY, ip TEXT NOT NULL, ts BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS ix_login_ip ON login_attempts(ip, ts);

-- Kullanıcı ve yetkilendirme altyapısı (mevcut tek-admin girişi bu aşamada korunur).
CREATE TABLE IF NOT EXISTS roles(
  id SERIAL PRIMARY KEY, key TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '', is_system BOOLEAN NOT NULL DEFAULT TRUE,
  created_at BIGINT NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS permissions(
  id SERIAL PRIMARY KEY, key TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  module TEXT NOT NULL, description TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS users(
  id BIGSERIAL PRIMARY KEY, username TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL,
  email TEXT, password_hash TEXT NOT NULL, role_id INT NOT NULL REFERENCES roles(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE, must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  created_at BIGINT NOT NULL DEFAULT 0, updated_at BIGINT NOT NULL DEFAULT 0,
  last_login_at BIGINT
);
CREATE INDEX IF NOT EXISTS ix_users_active ON users(is_active);
CREATE TABLE IF NOT EXISTS role_permissions(
  role_id INT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id INT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY(role_id, permission_id)
);
CREATE TABLE IF NOT EXISTS user_permissions(
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission_id INT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  allowed BOOLEAN NOT NULL,
  PRIMARY KEY(user_id, permission_id)
);
CREATE TABLE IF NOT EXISTS sessions(
  id BIGSERIAL PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE, created_at BIGINT NOT NULL,
  last_seen_at BIGINT NOT NULL, expires_at BIGINT NOT NULL,
  revoked_at BIGINT, user_agent TEXT, ip TEXT
);
CREATE INDEX IF NOT EXISTS ix_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS ix_sessions_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS user_preferences(
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL, value JSONB NOT NULL, updated_at BIGINT NOT NULL,
  PRIMARY KEY(user_id, key)
);
`;

// Eski sürümden geçiş: ülke alanı eklenir, "Dünya" kaynakları Ulusal'a taşınır (ülkeleri bilinenlere atanır).
async function migrate(pool) {
  await pool.query("ALTER TABLE sources ADD COLUMN IF NOT EXISTS country TEXT");
  await pool.query("ALTER TABLE sources ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 1");
  // Yalnızca eski kayıt varsa çalışır (her soğuk başlatmada gereksiz sorgu atılmaz)
  const need = await pool.query("SELECT 1 FROM sources WHERE country IS NULL OR category='dunya' OR country='INT' LIMIT 1");
  if (!need.rowCount) return;
  await pool.query("UPDATE sources SET country='INT' WHERE category='dunya' AND country IS NULL");
  await pool.query("UPDATE sources SET category='ulusal' WHERE category='dunya'");
  const known = PRESETS.filter((p) => p.country && p.country !== "TR");
  if (known.length) {
    await pool.query(
      "UPDATE sources s SET country=v.c FROM unnest($1::text[], $2::text[]) AS v(u, c) WHERE s.url=v.u AND s.country='INT'",
      [known.map((p) => p.url), known.map((p) => p.country)]
    );
  }
  await pool.query("UPDATE sources SET country='TR' WHERE country IS NULL");
}


async function seedAuthorization(pool) {
  await pool.query(`
    INSERT INTO roles(key,name,description,created_at) VALUES
      ('admin','Yönetici','Tüm sistem ve kullanıcı yönetimi',EXTRACT(EPOCH FROM NOW())::bigint),
      ('editor','Editör','Haber ve yayın akışı yönetimi',EXTRACT(EPOCH FROM NOW())::bigint),
      ('viewer','Görüntüleyici','Ortak haber havuzunu görüntüleme',EXTRACT(EPOCH FROM NOW())::bigint)
    ON CONFLICT(key) DO NOTHING
  `);
  await pool.query(`
    INSERT INTO permissions(key,name,module,description) VALUES
      ('news.view','Haberleri görüntüle','news','Ortak haber havuzunu görüntüleme'),
      ('news.create','Haber oluştur','news','Editoryal içerik oluşturma'),
      ('news.edit.own','Kendi haberini düzenle','news','Kendi editoryal içeriğini düzenleme'),
      ('news.edit.all','Tüm haberleri düzenle','news','Tüm editoryal içerikleri düzenleme'),
      ('news.delete','Haber sil','news','Editoryal içerik silme'),
      ('editorial.submit','İncelemeye gönder','editorial','İçeriği editör incelemesine gönderme'),
      ('editorial.approve','İçeriği onayla','editorial','İnceleme kararını verme'),
      ('editorial.publish','Yayınla','editorial','İçeriği yayınlama'),
      ('sources.view','Kaynakları görüntüle','sources','Haber kaynaklarını görüntüleme'),
      ('sources.manage','Kaynakları yönet','sources','Kaynak ekleme, düzenleme ve silme'),
      ('topics.manage','Konuları yönet','topics','Konu ve sınıflandırma yönetimi'),
      ('streams.manage','Canlı yayınları yönet','streams','Canlı yayın ekleme ve düzenleme'),
      ('users.view','Kullanıcıları görüntüle','users','Kullanıcı listesini görüntüleme'),
      ('users.manage','Kullanıcıları yönet','users','Kullanıcı oluşturma ve yetkilendirme'),
      ('system.manage','Sistem ayarlarını yönet','system','Sistem ayarlarını değiştirme'),
      ('reports.view','Raporları görüntüle','reports','Raporları görüntüleme ve dışa aktarma'),
      ('audit.view','Denetim kayıtlarını görüntüle','audit','İşlem geçmişini görüntüleme')
    ON CONFLICT(key) DO NOTHING
  `);
  await pool.query(`
    INSERT INTO role_permissions(role_id,permission_id)
    SELECT r.id,p.id FROM roles r CROSS JOIN permissions p
    WHERE r.key='admin'
    ON CONFLICT DO NOTHING
  `);
  await pool.query(`
    INSERT INTO role_permissions(role_id,permission_id)
    SELECT r.id,p.id FROM roles r JOIN permissions p ON p.key = ANY($1::text[])
    WHERE r.key='editor'
    ON CONFLICT DO NOTHING
  `, [['news.view','news.create','news.edit.all','news.delete','editorial.submit','editorial.approve','editorial.publish','sources.view','sources.manage','topics.manage','streams.manage','reports.view']]);
  // Muhabir hesaplarını Görüntüleyiciye taşı; hesap ve kullanıcı izinlerini koru.
  // Preview ortak veritabanını etkileyebileceğinden veri geçişini yalnızca Preview dışında çalıştır.
  if (process.env.VERCEL_ENV !== "preview") {
    await pool.query(`
      UPDATE users
         SET role_id=(SELECT id FROM roles WHERE key='viewer'), updated_at=EXTRACT(EPOCH FROM NOW())::bigint
       WHERE role_id=(SELECT id FROM roles WHERE key='reporter')
    `);
    await pool.query("DELETE FROM roles WHERE key='reporter'");
  }
  await pool.query(`
    INSERT INTO role_permissions(role_id,permission_id)
    SELECT r.id,p.id FROM roles r JOIN permissions p ON p.key = ANY($1::text[])
    WHERE r.key='viewer'
    ON CONFLICT DO NOTHING
  `, [['news.view','sources.view']]);
}

export async function ensureSchema() {
  if (!g.__hm.schema) {
    g.__hm.schema = (async () => {
      const pool = getPool();
      const run = async () => {
        await pool.query(DDL);
        await migrate(pool);
        await seedAuthorization(pool);
      };
      try {
        await run();
      } catch (e) {
        // Aynı anda iki soğuk başlatma tabloyu oluşturmaya çalışırsa bir kez daha dene.
        await new Promise((r) => setTimeout(r, 400));
        await run();
      }
    })().catch((e) => {
      g.__hm.schema = null;
      throw e;
    });
  }
  return g.__hm.schema;
}

export async function query(text, params) {
  await ensureSchema();
  return getPool().query(text, params);
}

export const now = () => Math.floor(Date.now() / 1000);

// Birden fazla tabloyu etkileyen işlemler tek PostgreSQL transaction'ında tamamlanır.
export async function transaction(callback) {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function kvGet(key) {
  const r = await query("SELECT value, updated_at FROM kv WHERE key=$1", [key]);
  return r.rows[0] ? { value: r.rows[0].value, updatedAt: r.rows[0].updated_at } : null;
}

export async function kvSet(key, value) {
  await query(
    `INSERT INTO kv(key,value,updated_at) VALUES($1,$2::jsonb,$3)
     ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=EXCLUDED.updated_at`,
    [key, JSON.stringify(value), now()]
  );
}

// Basit kilit (PgBouncer/Neon havuzuyla da çalışır): ttl saniye boyunca tek çalıştırıcı.
export async function acquireLease(name, ttl) {
  const t = now();
  const r = await query(
    `INSERT INTO kv(key,value,updated_at) VALUES($1,'{}'::jsonb,$2)
     ON CONFLICT (key) DO UPDATE SET updated_at=$2 WHERE kv.updated_at < $3
     RETURNING key`,
    ["lease:" + name, t, t - ttl]
  );
  return r.rowCount > 0;
}

export async function releaseLease(name) {
  await query("UPDATE kv SET updated_at=0 WHERE key=$1", ["lease:" + name]);
}
