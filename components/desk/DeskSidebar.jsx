"use client";

import { MarketsPanel, ClocksPanel, WeatherPanel } from "../Widgets";

export default function DeskSidebar({ showMarkets, showClocks, showWeather, widgets, nowSec, P, savePrefs }) {
  return (
    <aside className="side" aria-label="Bilgi panelleri">
      {showMarkets && <MarketsPanel m={widgets?.markets} nowSec={nowSec} onClose={() => savePrefs({ showMarkets: false })} />}
      {showClocks && <ClocksPanel onClose={() => savePrefs({ showClocks: false })} />}
      {showWeather && <WeatherPanel w={widgets?.weather} favCity={P.favCity}
        onFavCity={(c) => savePrefs({ favCity: c })} onClose={() => savePrefs({ showWeather: false })} />}
    </aside>
  );
}
