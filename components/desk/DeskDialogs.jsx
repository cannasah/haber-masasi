"use client";

import dynamic from "next/dynamic";

const Lightbox = dynamic(() => import("../Lightbox"), { ssr: false });
const SourcesDialog = dynamic(() => import("../Dialogs").then((m) => m.SourcesDialog), { ssr: false });
const AlertsDialog = dynamic(() => import("../Dialogs").then((m) => m.AlertsDialog), { ssr: false });
const SourcePicker = dynamic(() => import("../Dialogs").then((m) => m.SourcePicker), { ssr: false });
const TopicsDialog = dynamic(() => import("../Dialogs").then((m) => m.TopicsDialog), { ssr: false });
const StreamsDialog = dynamic(() => import("../Dialogs").then((m) => m.StreamsDialog), { ssr: false });

export default function DeskDialogs({ lb, imgItems, setLb, dlg, setDlg, afterSourceAdd, topics, load, loadTopics, P, savePrefs, onStreamsChanged }) {
  return (
    <>
      {lb >= 0 && imgItems.length > 0 && <Lightbox items={imgItems} index={Math.min(lb, imgItems.length - 1)} onIndex={setLb} onClose={() => setLb(-1)} />}
      {dlg === "sources" && <SourcesDialog open onClose={() => setDlg("")} onAdded={afterSourceAdd} topics={topics} onManageTopics={() => setDlg("topics")} />}
      {dlg === "picker" && <SourcePicker open onClose={() => setDlg("")} prefs={P} savePrefs={savePrefs} />}
      {dlg === "alerts" && <AlertsDialog open onClose={() => setDlg("")} onChanged={() => load({ quiet: true })} />}
      {dlg === "topics" && <TopicsDialog open onClose={() => setDlg("")} topics={topics} onChanged={async () => { await loadTopics(); load({ quiet: true }); }} />}
      {dlg === "streams" && <StreamsDialog open onClose={() => setDlg("")} onChanged={onStreamsChanged} />}
    </>
  );
}
