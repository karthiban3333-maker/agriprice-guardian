import React, { useEffect, useState } from "react";
import { WifiOff, Download, X, Loader2 } from "lucide-react";
import { useOffline } from "../context/OfflineContext";
import { usePreferences } from "../context/PreferencesContext";

export default function OfflineBanner() {
  const { isOnline, lastUpdated, canInstall, promptInstall, dismissInstall } = useOffline();
  const { language, t } = usePreferences();
  const [serverWaking, setServerWaking] = useState(false);

  useEffect(() => {
    const onWaking = (ev) => setServerWaking(Boolean(ev.detail));
    window.addEventListener("apg:server-waking", onWaking);
    return () => window.removeEventListener("apg:server-waking", onWaking);
  }, []);

  const formattedSync = lastUpdated
    ? new Date(lastUpdated).toLocaleString(language === "en" ? "en-IN" : "ta-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : t("earlier");

  return (
    <>
      {serverWaking && isOnline && (
        <div
          role="status"
          className="bg-amber-50 border-b border-amber-200 text-amber-950 px-4 py-2 text-xs font-bold flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#E7A83E] shrink-0" />
            {t("serverWaking")}
          </span>
        </div>
      )}

      {!isOnline && (
        <div
          role="status"
          className="bg-amber-100 border-b border-amber-300 text-amber-950 px-4 py-2.5 text-xs font-semibold flex flex-wrap items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-amber-800 shrink-0" />
            {t("offlineBanner", { time: formattedSync })}
          </span>
        </div>
      )}

      {canInstall && isOnline && (
        <div className="bg-[#E8F3EA] border-b border-[#238653]/25 text-[#174D35] px-4 py-2 text-xs font-medium flex items-center justify-between gap-3">
          <span>{t("installBanner")}</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={promptInstall}
              className="px-3 py-1 rounded-lg bg-[#174D35] text-white font-semibold inline-flex items-center gap-1.5 hover:bg-[#238653]"
            >
              <Download className="w-3.5 h-3.5" /> {t("installBtn")}
            </button>
            <button
              type="button"
              onClick={dismissInstall}
              aria-label={t("close")}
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
