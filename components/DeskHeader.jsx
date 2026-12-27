"use client";

import { useCallback, useRef, useState } from "react";
import Icon from "./Icon";
import useDismissible from "./desk/hooks/useDismissible";

export default function DeskHeader({ P, savePrefs, profile, lastRefresh, fmtTime, failing, setDlg, openX, toggleTheme, theme, logout }) {
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const closeProfile = useCallback(() => setProfileOpen(false), []);
  useDismissible(profileRef, profileOpen, closeProfile);
  const newsOnly = !P.showLive && P.showMarkets === false && P.showClocks === false && P.showWeather === false;
  const setPanel = (key) => {
    const next = key === "showLive" ? !P[key] : P[key] === false;
    savePrefs({ workspaceMode: "all", [key]: next, ...(key !== "showLive" ? { showSidebar: true } : {}) });
  };
  const setWorkspace = (all) => {
    if (all ? P.showLive && P.showMarkets !== false && P.showClocks !== false && P.showWeather !== false : newsOnly) return;
    savePrefs({ workspaceMode: all ? "all" : "news", showLive: all, showMarkets: all,
      showClocks: all, showWeather: all, ...(all ? { showSidebar: true } : {}) });
  };
  const displayName = profile?.displayName || profile?.username || "";
  const words = displayName.trim().split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? words[0][0] + words.at(-1)[0] : words[0]?.slice(0, 2) || "").toLocaleUpperCase("tr-TR");

  return (
    <header className="mast">
      <nav className="mast-bar" aria-label="Haber Masası araçları">
        <div className="mast-brand">
          <img className="mast-logo" src="/et24-white.svg" alt="" />
          <div className="mast-brand-copy">
            <strong>El Turco 24</strong>
            <div className="mast-brand-meta">
              <span className="mast-live"><i />Canlı</span>
              <span className="mast-update" title={lastRefresh?.ts ? new Date(lastRefresh.ts * 1000).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" }) : "Henüz güncelleme yok"}>
                Güncelleme: {lastRefresh?.ts ? fmtTime(lastRefresh.ts) : "—"}
              </span>
            </div>
          </div>
        </div>

        <div className="mast-center" aria-label="Pencere kontrolleri">
          <button className={"hbtn" + (P.showLive ? " on" : "")} aria-pressed={!!P.showLive}
            onClick={() => setPanel("showLive")} aria-label="Canlı yayın" title="Canlı yayın penceresini aç/kapat">
            <Icon name="tv" size={19} /><span>Canlı yayın</span>
          </button>
          <button className={"hbtn" + (P.showMarkets !== false ? " on" : "")} aria-pressed={P.showMarkets !== false}
            onClick={() => setPanel("showMarkets")} aria-label="Piyasalar" title="Piyasalar penceresini aç/kapat">
            <Icon name="layers" size={19} /><span>Piyasalar</span>
          </button>
          <button className={"hbtn" + (P.showClocks !== false ? " on" : "")} aria-pressed={P.showClocks !== false}
            onClick={() => setPanel("showClocks")} aria-label="Dünya saatleri" title="Dünya saatleri penceresini aç/kapat">
            <Icon name="clock" size={19} /><span>Dünya saatleri</span>
          </button>
          <button className={"hbtn" + (P.showWeather !== false ? " on" : "")} aria-pressed={P.showWeather !== false}
            onClick={() => setPanel("showWeather")} aria-label="Hava durumu" title="Hava durumu penceresini aç/kapat">
            <Icon name="cloud" size={19} /><span>Hava durumu</span>
          </button>
        </div>

        <div className="mast-actions">
          <div className="workspace-modes" role="group" aria-label="Çalışma alanı görünümü">
            <button className={"workspace-mode" + (!newsOnly ? " on" : "")} type="button" aria-pressed={!newsOnly}
              onClick={() => setWorkspace(true)} title="Genel takip: tüm paneller" aria-label="Genel takip">
              <Icon name="layout-panel-right" size={15} /><span>Genel takip</span>
            </button>
            <button className={"workspace-mode" + (newsOnly ? " on" : "")} type="button" aria-pressed={newsOnly}
              onClick={() => setWorkspace(false)} title="Sadece haber akışı" aria-label="Sadece haber akışı">
              <Icon name="list" size={15} /><span>Haber akışı</span>
            </button>
          </div>
          <div className="mast-tools">
            <button className="hbtn" onClick={() => setDlg("alerts")} aria-label="Uyarılar" title="Uyarılar">
              <Icon name="bell" size={18} /><span>Uyarılar</span>
            </button>
            <button className="hbtn" onClick={() => setDlg("sources")} aria-label="Kaynaklar" title="Kaynakları yönet">
              <Icon name="rss" size={18} /><span>Kaynaklar</span>
              {failing > 0 && <b className="badge-n" title={failing + " kaynakta hata var"}>{failing}</b>}
            </button>
            <a className="hbtn" href="/admin" aria-label="Yönetim" title="Kullanıcı yönetimi">
              <Icon name="users" size={18} /><span>Yönetim</span>
            </a>
            <button className="hbtn mast-logout" onClick={logout} aria-label="Çıkış" title="Oturumu kapat">
              <Icon name="door-open" size={18} /><span>Çıkış</span>
            </button>
            <div className="mast-profile-wrap" ref={profileRef}>
              <button className={"mast-profile" + (profileOpen ? " on" : "")} type="button"
                onClick={() => setProfileOpen((v) => !v)} aria-expanded={profileOpen}
                aria-label="Profil ve görünüm ayarları" title="Profil ve görünüm ayarları">
                {initials || <Icon name="user-round" size={16} />}
              </button>
              {profileOpen && (
                <div className="mast-profile-menu">
                  {displayName && <strong className="mast-profile-name">{displayName}</strong>}
                  <button type="button" onClick={() => { toggleTheme(); setProfileOpen(false); }}>
                    <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
                    {theme === "dark" ? "Gündüz modu" : "Gece modu"}
                  </button>
                  <button type="button" onClick={() => { openX(); setProfileOpen(false); }}>
                    <Icon name="xlogo" size={15} /> X'i aç
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>
    </header>
  );
}
