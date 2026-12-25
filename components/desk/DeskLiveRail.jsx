"use client";

import LivePanel from "../LivePanel";
import { LIVE } from "@/lib/live";

export default function DeskLiveRail({ P, streams, savePrefs, liveW, railRef, startResize, resizeKey, setDlg }) {
  return (
    <>
        {P.showLive && (
          <div className="rail-l">
            <div className="rail-scroll" ref={railRef}>
              <LivePanel P={P} streams={streams} savePrefs={savePrefs} onManage={() => setDlg("streams")} effectiveWidth={liveW} />
            </div>
            <div className="resizer" role="separator" aria-orientation="vertical" tabIndex={0}
              aria-label="Canlı yayın alanının genişliği: sürükle ya da sağ/sol ok tuşlarına bas"
              aria-valuemin={LIVE.minW} aria-valuemax={LIVE.maxW} aria-valuenow={P.liveWidth || liveW || undefined}
              onPointerDown={startResize} onKeyDown={resizeKey} />
          </div>
        )}
    </>
  );
}
