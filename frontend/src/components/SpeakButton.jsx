import React from "react";
import { Volume2 } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";

export function speakSentence(text, lang = "ta") {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "en" ? "en-IN" : "ta-IN";
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors
  }
}

export default function SpeakButton({
  text,
  lang,
  className = "",
  variant = "soft",
  size = "md",
  ariaLabel,
}) {
  const { language, t } = usePreferences();
  const activeLang = lang || language || "ta";
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  if (!supported) return null;

  const sizeClass =
    size === "lg" ? "w-14 h-14" : size === "sm" ? "w-10 h-10" : "w-12 h-12";

  const colorClass =
    variant === "overlay"
      ? "bg-white/20 hover:bg-white/30 text-white border border-white/30"
      : "bg-[#E8F3EA] hover:bg-[#d4ebd9] text-[#174D35] border border-[#238653]/20 dark:bg-emerald-900/50 dark:text-emerald-200";

  return (
    <button
      type="button"
      onClick={() => speakSentence(text, activeLang)}
      aria-label={ariaLabel || t("speakAloud")}
      title={ariaLabel || t("speakAloud")}
      className={`rounded-full flex items-center justify-center shrink-0 transition-colors ${sizeClass} ${colorClass} ${className}`}
    >
      <Volume2 className="w-5 h-5" />
    </button>
  );
}
