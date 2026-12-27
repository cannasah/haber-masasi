"use client";

import LivePanel from "../LivePanel";
import { LIVE } from "@/lib/live";

export default function DeskLiveRail({ P, streams, savePrefs, liveW, liveMax, railRef, startResize, resizeKey, setDlg }) {
  return (
    <>
        {P.showLive && (
          <div className="rail-l">
            <div className="rail-scroll" ref={railRef}>
              <LivePanel P={P} streams={streams} savePrefs={savePrefs} onManage={() => setDlg("streams")} effectiveWidth={liveW} maxWidth={liveMax} />
            </div>
            <div className="resizer" role="separator" aria-orientation="vertical" tabIndex={0}
              aria-label="Canlı yayın alanının genişliği: sürükle ya da sağ/sol ok tuşlarına bas"
              aria-valuemin={LIVE.minW} aria-valuemax={liveMax} aria-valuenow={liveW || undefined}
              onPointerDown={startResize} onKeyDown={resizeKey} />
          </div>
        )}
    </>
  );
}
