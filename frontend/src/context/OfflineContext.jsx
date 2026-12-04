import React, { createContext, useContext, useEffect, useState } from "react";

const OfflineContext = createContext(null);

export function OfflineProvider({ children }) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [lastUpdated, setLastUpdated] = useState(() => {
    try {
      return localStorage.getItem("apg_last_sync_at") || null;
    } catch {
      return null;
    }
  });
  const [installPromptEvent, setInstallPromptEvent] = useState(null);
  const [installDismissed, setInstallDismissed] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleSync = (e) => {
      const ts = e.detail || new Date().toISOString();
      setLastUpdated(ts);
    };
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    const handleInstalled = () => {
      setInstallPromptEvent(null);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("apg:data-synced", handleSync);
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("apg:data-synced", handleSync);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const promptInstall = async () => {
    if (!installPromptEvent) return false;
    try {
      await installPromptEvent.prompt();
      const choice = await installPromptEvent.userChoice;
      setInstallPromptEvent(null);
      return choice?.outcome === "accepted";
    } catch {
      return false;
    }
  };

  return (
    <OfflineContext.Provider
      value={{
        isOnline,
        lastUpdated,
        canInstall: Boolean(installPromptEvent) && !installDismissed,
        promptInstall,
        dismissInstall: () => setInstallDismissed(true),
      }}
    >
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline() {
  return useContext(OfflineContext);
}
