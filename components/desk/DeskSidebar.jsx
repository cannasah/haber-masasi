"use client";

import { MarketsPanel, ClocksPanel, WeatherPanel } from "../Widgets";

export default function DeskSidebar({ wide, widgets, nowSec, P, savePrefs }) {
  return (
        <aside className="side">
          <details className="fold" open={wide}>
            <summary>Piyasalar, saatler ve hava durumu</summary>
            <MarketsPanel m={widgets?.markets} nowSec={nowSec} />
            <ClocksPanel />
            <WeatherPanel w={widgets?.weather} favCity={P.favCity} onFavCity={(c) => savePrefs({ favCity: c })} />
          </details>
        </aside>
  );
}
