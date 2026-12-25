"use client";

import { MarketsPanel, ClocksPanel, WeatherPanel } from "../Widgets";

export default function DeskSidebar({ wide, widgets, nowSec, P, savePrefs }) {
  return (
        <aside className="side">
          <div className="side-window-head">
            <strong>Piyasalar ve dünya saatleri</strong>
            <button className="ibtn-s" onClick={() => savePrefs({ showSidebar: false })} aria-label="Yan panelleri kapat" title="Panelleri kapat">×</button>
          </div>
          <details className="fold" open={wide}>
            <summary>Panelleri göster / gizle</summary>
            <MarketsPanel m={widgets?.markets} nowSec={nowSec} />
            <ClocksPanel />
            <WeatherPanel w={widgets?.weather} favCity={P.favCity} onFavCity={(c) => savePrefs({ favCity: c })} />
          </details>
        </aside>
  );
}
