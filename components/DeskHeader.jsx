"use client";

import { useState } from "react";
import Icon from "./Icon";

export default function DeskHeader({ P, savePrefs, refresh, refreshing, lastRefresh, fmtTime, failing, setDlg, openX, toggleTheme, theme, logout }) {
  const [profileOpen, setProfileOpen] = useState(false);
  const newsOnly = P.workspaceMode === "news";
  const setPanel = (key) => {
    const next = !P[key];
    savePrefs({ workspaceMode: "all", [key]: next, ...(key !== "showLive" ? { showSidebar: true } : {}) });
  };
  const toggleWorkspace = () => {
    if (newsOnly) {
      savePrefs({ workspaceMode: "all", showLive: true, showMarkets: true, showClocks: true, showWeather: true, showSidebar: true });
    } else {
      savePrefs({ workspaceMode: "news", showLive: false, showMarkets: false, showClocks: false, showWeather: false });
    }
  };

  return (
    <header className="mast">
      <nav className="mast-bar" aria-label="Haber Masası araçları">
        <div className="mast-brand">
          <div className="mast-brand-main">
            <img src="/et24.svg" alt="ET24" />
            <strong>Elturco24</strong>
          </div>
          <div className="mast-brand-meta">
            <span className="mast-live"><i />Canlı</span>
            <button className="mast-update" type="button" onClick={refresh} disabled={refreshing}
              title="Haber ve piyasa verilerini şimdi güncelle">
              <Icon name="refresh" size={12} className={refreshing ? "spin" : ""} />
              <span>Güncelleme: {refreshing ? "çekiliyor…" : lastRefresh?.ts ? fmtTime(lastRefresh.ts) : "—"}</span>
            </button>
          </div>
        </div>

        <div className="mast-center" aria-label="Pencere kontrolleri">
          <button className={"hbtn" + (P.showLive ? " on" : "")} aria-pressed={!!P.showLive}
            onClick={() => setPanel("showLive")} title="Canlı yayın penceresini aç/kapat">
            <Icon name="tv" size={19} /><span>Canlı yayın</span>
          </button>
          <button className={"hbtn" + (P.showMarkets !== false ? " on" : "")} aria-pressed={P.showMarkets !== false}
            onClick={() => setPanel("showMarkets")} title="Piyasalar penceresini aç/kapat">
            <Icon name="layers" size={19} /><span>Piyasalar</span>
          </button>
          <button className={"hbtn" + (P.showClocks !== false ? " on" : "")} aria-pressed={P.showClocks !== false}
            onClick={() => setPanel("showClocks")} title="Dünya saatleri penceresini aç/kapat">
            <Icon name="clock" size={19} /><span>Dünya saatleri</span>
          </button>
          <button className={"hbtn" + (P.showWeather !== false ? " on" : "")} aria-pressed={P.showWeather !== false}
            onClick={() => setPanel("showWeather")} title="Hava durumu penceresini aç/kapat">
            <Icon name="cloud" size={19} /><span>Hava durumu</span>
          </button>
        </div>

        <div className="mast-actions">
          <button className={"workspace-toggle" + (newsOnly ? " news-only" : "")} type="button"
            onClick={toggleWorkspace} aria-pressed={!newsOnly}
            title={newsOnly ? "Tüm pencereleri aç" : "Yalnızca haber akışını göster"}>
            <Icon name="pin" size={16} />
            <span className="workspace-toggle-label">{newsOnly ? "Haber akışı" : "Tüm pencereler"}</span>
            <span className="workspace-switch"><i /></span>
          </button>
          <div className="mast-tools">
            <button className="hbtn" onClick={() => setDlg("alerts")} title="Uyarılar">
              <Icon name="bell" size={18} /><span>Uyarılar</span>
            </button>
            <button className="hbtn" onClick={() => setDlg("sources")} title="Kaynakları yönet">
              <Icon name="rss" size={18} /><span>Kaynaklar</span>
              {failing > 0 && <b className="badge-n" title={failing + " kaynakta hata var"}>{failing}</b>}
            </button>
            <a className="hbtn" href="/admin" title="Kullanıcı yönetimi">
              <Icon name="users" size={18} /><span>Yönetim</span>
            </a>
            <button className="hbtn mast-logout" onClick={logout} title="Oturumu kapat">
              <Icon name="door-open" size={18} /><span>Çıkış</span>
            </button>
            <div className="mast-profile-wrap">
              <button className={"mast-profile" + (profileOpen ? " on" : "")} type="button"
                onClick={() => setProfileOpen((v) => !v)} aria-expanded={profileOpen}
                aria-label="Profil ve görünüm ayarları" title="Profil ve görünüm ayarları">
                <Icon name="user-round" size={19} />
              </button>
              {profileOpen && (
                <div className="mast-profile-menu">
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
