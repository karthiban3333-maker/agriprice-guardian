import React, { createContext, useContext, useEffect, useState } from "react";
import { isWebGLAvailable, isLowEndDevice } from "../utils/webgl";

const PreferencesContext = createContext(null);

export function PreferencesProvider({ children }) {
  const [reduceEffects, setReduceEffects] = useState(() => {
    try {
      return localStorage.getItem("apg_reduce_effects") === "true";
    } catch {
      return false;
    }
  });

  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem("apg_dark_mode") === "true";
    } catch {
      return false;
    }
  });

  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(
    typeof window !== "undefined" ? window.innerWidth < 768 : false
  );
  const [webglSupported] = useState(() => isWebGLAvailable());
  const [lowEndDevice] = useState(() => isLowEndDevice());
  const [tabVisible, setTabVisible] = useState(
    typeof document !== "undefined" ? document.visibilityState === "visible" : true
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const onChange = (e) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", onChange);

    const onResize = () => setIsMobileViewport(window.innerWidth < 768);
    window.addEventListener("resize", onResize);

    const onVis = () => setTabVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVis);

    return () => {
      mq.removeEventListener("change", onChange);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("apg_reduce_effects", String(reduceEffects));
    } catch {
      // Ignore storage failures
    }
  }, [reduceEffects]);

  useEffect(() => {
    try {
      localStorage.setItem("apg_dark_mode", String(darkMode));
    } catch {
      // Ignore
    }
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [darkMode]);

  const effectsDisabled = reduceEffects || prefersReducedMotion;
  const canRenderHeavy3D = !effectsDisabled && webglSupported && !lowEndDevice;
  const canRenderHero3D = canRenderHeavy3D && !isMobileViewport;

  return (
    <PreferencesContext.Provider
      value={{
        reduceEffects,
        setReduceEffects,
        darkMode,
        setDarkMode,
        prefersReducedMotion,
        effectsDisabled,
        isMobileViewport,
        webglSupported,
        lowEndDevice,
        canRenderHeavy3D,
        canRenderHero3D,
        tabVisible,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  return useContext(PreferencesContext);
}
