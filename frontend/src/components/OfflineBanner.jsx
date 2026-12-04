import React from "react";
import { WifiOff, Download, X } from "lucide-react";
import { useOffline } from "../context/OfflineContext";

export default function OfflineBanner() {
  const { isOnline, lastUpdated, canInstall, promptInstall, dismissInstall } = useOffline();

  const formattedSync = lastUpdated
    ? new Date(lastUpdated).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "earlier";

  return (
    <>
      {!isOnline && (
        <div
          role="status"
          className="bg-amber-100 border-b border-amber-300 text-amber-950 px-4 py-2.5 text-xs font-semibold flex flex-wrap items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-amber-800 shrink-0" />
            Offline — showing cached data last updated {formattedSync} (not live). Creating alerts, saving crops, or editing records is disabled until reconnected.
          </span>
        </div>
      )}

      {canInstall && isOnline && (
        <div className="bg-[#E8F3EA] border-b border-[#238653]/25 text-[#174D35] px-4 py-2 text-xs font-medium flex items-center justify-between gap-3">
          <span>Install AgriPrice Guardian on your phone for quick offline access to cached mandi prices.</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={promptInstall}
              className="px-3 py-1 rounded-lg bg-[#174D35] text-white font-semibold inline-flex items-center gap-1.5 hover:bg-[#238653]"
            >
              <Download className="w-3.5 h-3.5" /> Add to Home Screen
            </button>
            <button
              type="button"
              onClick={dismissInstall}
              aria-label="Dismiss install banner"
              className="p-1 text-[#174D35]/70 hover:text-[#174D35]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
