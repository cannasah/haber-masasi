"use client";

import Icon from "./Icon";

export default function DeskHeader({ P, savePrefs, refresh, refreshing, lastRefresh, fmtTime, failing, setDlg, openX, toggleTheme, theme, logout }) {
  return (
    <header className="mast">
      <nav className="mast-bar" aria-label="Araçlar">
        <button className={"hbtn" + (P.showSidebar !== false ? " on" : "")} aria-pressed={P.showSidebar !== false} onClick={() => savePrefs({ showSidebar: P.showSidebar === false })} title="Piyasalar ve dünya saatleri panellerini aç/kapat">\n          <Icon name="layout-panel-right" size={18} /><span>Paneller</span>\n        </button>\n        <button className={"hbtn" + (P.showLive ? " on" : "")} aria-pressed={P.showLive} onClick={() => savePrefs({ showLive: !P.showLive })} title="Canlı yayın alanını aç/kapat">
          <Icon name="tv" size={18} /><span>Canlı yayın</span>
        </button>
        <button className="hbtn" onClick={refresh} disabled={refreshing} title="Haberleri, kurları ve havayı şimdi güncelle">
          <Icon name="refresh" size={18} className={refreshing ? "spin" : ""} />
          <span>{refreshing ? "Güncelleniyor…" : "Güncelle"}{lastRefresh && !refreshing ? <small> · {fmtTime(lastRefresh.ts)}</small> : null}</span>
        </button>
        <button className="hbtn" onClick={() => setDlg("alerts")} title="Anahtar kelime uyarıları">
          <Icon name="bell" size={18} /><span>Uyarılar</span>
        </button>
        <button className="hbtn" onClick={() => setDlg("sources")} title="Kaynakları yönet">
          <Icon name="rss" size={18} /><span>Kaynaklar</span>
          {failing > 0 && <b className="badge-n" title={failing + " kaynakta hata var"}>{failing}</b>}
        </button>
        <a className="hbtn" href="/admin" title="Kullanıcı yönetimi">
          <Icon name="users" size={18} /><span>Yönetim</span>
        </a>
        <button className="hbtn" onClick={openX} title="X'i telefon boyutunda ayrı pencerede aç">
          <Icon name="xlogo" size={16} /><span>X</span>
        </button>
        <button className="hbtn" onClick={toggleTheme} title={theme === "dark" ? "Gündüz moduna geç" : "Gece moduna geç"}>
          <Icon name={theme === "dark" ? "sun" : "moon"} size={18} /><span>{theme === "dark" ? "Gündüz" : "Gece"}</span>
        </button>
        <button className="hbtn" onClick={logout} title="Çıkış yap">
          <Icon name="logout" size={18} /><span>Çıkış</span>
        </button>
      </nav>
    </header>
  );
}
