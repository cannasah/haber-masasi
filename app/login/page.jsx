"use client";
import { useState } from "react";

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

export default function Login() {
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
      <div className="login-world" aria-hidden="true">
        <svg className="login-map" viewBox="0 0 1440 760" preserveAspectRatio="xMidYMid slice">
          <defs>
            <pattern id="mapDots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="#3986df" opacity=".72" /></pattern>
            <linearGradient id="mapGlow" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#1763b6" stopOpacity=".12"/><stop offset="1" stopColor="#55a6ff" stopOpacity=".48"/></linearGradient>
            <filter id="softGlow"><feGaussianBlur stdDeviation="5"/></filter>
          </defs>
          <g fill="url(#mapDots)" stroke="#2e77c4" strokeOpacity=".42" strokeWidth="1.2">
            <path d="M92 165 145 112 238 91 296 119 343 111 388 147 365 187 319 207 296 252 257 266 234 318 195 326 169 289 128 276 105 225Z"/>
            <path d="m322 343 48 15 44 58-8 70-31 79-25 93-29-36-10-85-28-69 8-72Z"/>
            <path d="m630 137 46-35 76 9 30 35-25 31-69 2-39-18Z"/>
            <path d="m690 205 69-38 93 12 46 42-22 44-61 9-23 51-47 14-28-47-40-22Z"/>
            <path d="m842 165 92-57 132 13 72 42 93 2 94 49-21 51-73 9-52 49-89-10-47 48-51-26-20-66-57-21-48 15-35-48Z"/>
            <path d="m1032 355 57-22 64 39 30 67-42 47-56-29-33-59Z"/>
            <path d="m1231 522 72-24 78 37-17 55-78 22-62-37Z"/>
          </g>
          <g className="map-routes" fill="none" strokeWidth="1.5">
            <path d="M220 210 Q480 20 730 230 T1215 220" stroke="#2589ed"/>
            <path d="M355 430 Q690 170 1035 350 T1320 300" stroke="#d83d52"/>
            <path d="M225 210 Q500 560 830 255" stroke="#2589ed"/>
            <path d="M730 230 Q930 520 1215 220" stroke="#d83d52"/>
          </g>
          <g className="map-points">
            <circle cx="220" cy="210" r="9"/><circle cx="355" cy="430" r="8"/><circle cx="730" cy="230" r="10"/><circle cx="1035" cy="350" r="8"/><circle cx="1215" cy="220" r="9"/><circle cx="830" cy="255" r="6"/>
          </g>
        </svg>
        <span className="agency-tag tag-ap">AP <i/></span>
        <span className="agency-tag tag-reuters">REUTERS <i/></span>
        <span className="agency-tag tag-afp">AFP <i/></span>
        <span className="agency-tag tag-aa">AA <i/></span>
        <span className="agency-tag tag-dha">DHA <i/></span>
        <span className="agency-tag tag-iha">İHA <i/></span>
        <span className="login-live-note"><b/> DÜNYA HABER AĞI <small>ANLIK AKIŞ</small></span>
      </div>
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand">
          <svg className="login-logo" viewBox="0 0 1500 1500" role="img" aria-label="24 ET" xmlns="http://www.w3.org/2000/svg"><path fill="#ffffff" d="M 394,393 L 399,399 L 405,400 L 421,411 L 451,427 L 453,426 L 455,429 L 478,441 L 500,417 L 520,407 L 534,405 L 536,403 L 562,403 L 583,411 L 595,422 L 594,424 L 598,430 L 598,438 L 600,440 L 598,457 L 594,469 L 578,493 L 414,647 L 415,719 L 724,719 L 726,643 L 935,643 L 937,719 L 1046,719 L 1047,644 L 1105,642 L 1105,553 L 1047,551 L 1046,484 L 939,484 L 937,552 L 861,551 L 927,454 L 1003,348 L 1002,346 L 1021,321 L 1019,318 L 905,318 L 900,323 L 724,569 L 723,628 L 575,627 L 671,536 L 695,504 L 709,474 L 713,455 L 713,440 L 715,438 L 711,401 L 699,373 L 691,363 L 664,338 L 662,339 L 654,332 L 632,322 L 611,316 L 608,317 L 604,314 L 594,314 L 592,312 L 548,310 L 545,312 L 511,314 L 508,317 L 503,316 L 501,318 L 481,322 L 445,340 L 430,351 L 404,377 Z"/><path fill="#ffffff" d="M738 788H1095V879H973V1189H860V880H738Z"/><path fill="#ffffff" d="M404 788H717V877H519V940H692V1027H518V1099H725V1189H404Z"/></svg>
        </div>
        <label>
          <span>Kullanıcı adı</span>
          <input autoFocus autoComplete="username" value={user} onChange={(e) => setUser(e.target.value)} required />
        </label>
        <label>
          <span>Şifre</span>
          <div className="login-password-field"><input type={showPassword ? "text" : "password"} autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} required /><button type="button" className="password-toggle" aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"} aria-pressed={showPassword} onClick={() => setShowPassword((v) => !v)}><PasswordEye visible={showPassword} /></button></div>
        </label>
        {err ? <p className="err" role="alert">{err}</p> : null}
        <button className="btn primary wide" disabled={busy}>{busy ? "Giriş yapılıyor…" : "Giriş yap"}</button>
      </form>
    </main>
  );
}
