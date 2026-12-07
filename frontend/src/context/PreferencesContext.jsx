import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { isWebGLAvailable, isLowEndDevice } from "../utils/webgl";
import { getT, normalizeLang, translate } from "../utils/i18n";

const PreferencesContext = createContext(null);

function readSavedLanguageState() {
  try {
    const saved = localStorage.getItem("apg_lang");
    if (saved === "ta" || saved === "en") {
      return { lang: saved, chosen: true };
    }
  } catch {
    // Ignore storage errors
  }
  return { lang: "ta", chosen: false };
}

export function PreferencesProvider({ children }) {
  const initialLang = useMemo(() => readSavedLanguageState(), []);
  const [language, setLanguageState] = useState(initialLang.lang);
  const [hasChosenLanguage, setHasChosenLanguage] = useState(initialLang.chosen);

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

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = language === "en" ? "en-IN" : "ta-IN";
    }
  }, [language]);

  const setLanguage = useCallback((nextLang, { explicit = true } = {}) => {
    const safeLang = normalizeLang(nextLang);
    setLanguageState(safeLang);
    setHasChosenLanguage(true);
    try {
      localStorage.setItem("apg_lang", safeLang);
      if (explicit) {
        localStorage.setItem("apg_lang_explicit", "1");
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  const hasExplicitLanguageChoice = useCallback(() => {
    try {
      return localStorage.getItem("apg_lang_explicit") === "1";
    } catch {
      return false;
    }
  }, []);

  const t = useCallback((key, vars) => translate(language, key, vars), [language]);
  const tObj = useMemo(() => getT(language), [language]);

  const effectsDisabled = reduceEffects || prefersReducedMotion;
  const canRenderHeavy3D = !effectsDisabled && webglSupported && !lowEndDevice;
  const canRenderHero3D = canRenderHeavy3D && !isMobileViewport;

  return (
    <PreferencesContext.Provider
      value={{
        language,
        hasChosenLanguage,
        hasExplicitLanguageChoice,
        setLanguage,
        t,
        tObj,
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

export function useLanguage() {
  return useContext(PreferencesContext);
}
