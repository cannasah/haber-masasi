"use client";
import { useState } from "react";
import BrandMark from "@/components/BrandMark";

export default function Login() {
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user, pass }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        try {
          sessionStorage.setItem("hm-tab", "1");
        } catch {}
        window.location.href = "/";
        return;
      }
      setErr(d.error || "Giriş yapılamadı");
    } catch {
      setErr("Sunucuya ulaşılamadı");
    }
    setBusy(false);
  }

  return (
    <main className="login">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand">
          <BrandMark size={64} className="big" />
          <h1>Haber Masası</h1>
        </div>
        <label>
          <span>Kullanıcı adı</span>
          <input autoFocus autoComplete="username" value={user} onChange={(e) => setUser(e.target.value)} required />
        </label>
        <label>
          <span>Şifre</span>
          <input type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} required />
        </label>
        {err ? <p className="err" role="alert">{err}</p> : null}
        <button className="btn primary wide" disabled={busy}>{busy ? "Giriş yapılıyor…" : "Giriş yap"}</button>
      </form>
    </main>
  );
}
