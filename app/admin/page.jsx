"use client";
import { useCallback, useEffect, useState } from "react";

const dateLabel = (value) => value ? new Date(Number(value) * 1000).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" }) : "—";

function PasswordEye({ visible }) {
  return visible ? (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m3 3 18 18" />
      <path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a16 16 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10.7 10.7 0 0 0 4.1-.8" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}

export default function AdminUsersPage() {
  const [data, setData] = useState({ users: [], roles: [], currentUserId: null });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ username: "", displayName: "", email: "", password: "", role: "viewer" });
  const [showPassword, setShowPassword] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/users", { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Kullanıcılar yüklenemedi.");
      setData(result);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function createUser(e) {
    e.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Kullanıcı oluşturulamadı.");
      setForm({ username: "", displayName: "", email: "", password: "", role: "viewer" });
      setNotice("Kullanıcı oluşturuldu.");
      await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function deleteUser(user) {
    if (!window.confirm(`“${user.display_name}” (@${user.username}) hesabı kalıcı olarak silinsin mi? Bu işlem geri alınamaz.`)) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/users", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: user.id }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Kullanıcı silinemedi.");
      setNotice("Kullanıcı kalıcı olarak silindi.");
      await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function updateUser(id, patch) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...patch }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Kullanıcı güncellenemedi.");
      setNotice("Kullanıcı bilgileri güncellendi.");
      await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  return (
    <main className="admin-page">
      <header className="admin-top">
        <a className="btn" href="/">← Haber ekranına dön</a>
        <div><span className="admin-kicker">EL TURCO 24 / YÖNETİM</span><h1>Kullanıcı yönetimi</h1><p>Hesapları, rollerini ve erişim durumlarını buradan yönet.</p></div>
        <button className="btn" onClick={load} disabled={loading}>Yenile</button>
      </header>

      {error && <div className="admin-alert error" role="alert">{error}</div>}
      {notice && <div className="admin-alert success" role="status">{notice}</div>}

      <section className="admin-panel">
        <div className="admin-section-head"><div><h2>Yeni kullanıcı</h2><p>İlk şifre en az 12 karakter olmalı.</p></div></div>
        <form className="admin-form" onSubmit={createUser}>
          <label>Kullanıcı adı<input required minLength={3} maxLength={40} pattern="[A-Za-z0-9._-]+" autoComplete="off" value={form.username} onChange={e=>setForm({...form,username:e.target.value})} /></label>
          <label>Ad soyad<input required maxLength={100} value={form.displayName} onChange={e=>setForm({...form,displayName:e.target.value})} /></label>
          <label>E-posta <span className="admin-muted">(isteğe bağlı)</span><input type="email" maxLength={254} value={form.email} onChange={e=>setForm({...form,email:e.target.value})} /></label>
          <label>İlk şifre<div className="admin-password-field"><input required type={showPassword ? "text" : "password"} minLength={12} maxLength={1024} autoComplete="new-password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} /><button type="button" className="mini" aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"} aria-pressed={showPassword} onClick={()=>setShowPassword(v=>!v)}><PasswordEye visible={showPassword} /></button></div></label>
          <label>Rol<select value={form.role} onChange={e=>setForm({...form,role:e.target.value})}>{data.roles.map(role=><option key={role.key} value={role.key}>{role.name}</option>)}</select></label>
          <button className="btn primary" disabled={busy}>{busy ? "Kaydediliyor…" : "Kullanıcı oluştur"}</button>
        </form>
      </section>

      <section className="admin-panel">
        <div className="admin-section-head"><div><h2>Kayıtlı kullanıcılar</h2><p>{data.users.length} hesap · ortak haber havuzu</p></div></div>
        {loading ? <p className="admin-muted">Yükleniyor…</p> : data.users.length === 0 ? <p className="admin-muted">Henüz kullanıcı yok.</p> : (
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Kullanıcı</th><th>Rol</th><th>Durum</th><th>Son giriş</th><th>İşlem</th></tr></thead><tbody>
            {data.users.map(user=><tr key={user.id}>
              <td><strong>{user.display_name}</strong><small>@{user.username}{user.email ? " · "+user.email : ""}{user.id===data.currentUserId ? " · Sen" : ""}</small></td>
              <td><select aria-label={user.username+" rolü"} value={user.role_key} disabled={busy} onChange={e=>updateUser(user.id,{role:e.target.value})}>{data.roles.map(role=><option key={role.key} value={role.key}>{role.name}</option>)}</select></td>
              <td><span className={"admin-status "+(user.is_active?"active":"inactive")}>{user.is_active?"Aktif":"Pasif"}</span></td>
              <td>{dateLabel(user.last_login_at)}</td>
              <td><div className="admin-user-actions"><button className={"mini "+(user.is_active?"danger":"")} disabled={busy || (user.id===data.currentUserId && user.is_active)} onClick={()=>updateUser(user.id,{isActive:!user.is_active})}>{user.is_active?"Pasifleştir":"Etkinleştir"}</button><button className="mini danger" disabled={busy || user.id===data.currentUserId} onClick={()=>deleteUser(user)}>Sil</button></div></td>
            </tr>)}
          </tbody></table></div>
        )}
      </section>
      <p className="admin-footnote">Güvenlik: Yetkiler sunucu tarafında denetlenir. Pasifleştirilen kullanıcının mevcut oturumları kapatılır; kendi hesabını silemezsin ve sistemde en az bir aktif yönetici korunur. Silme işlemi kalıcıdır.</p>
    </main>
  );
}
