import React from "react";
import { Languages } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";
import { useAuth } from "../context/AuthContext";

export default function LanguageToggleButton({ className = "", variant = "light" }) {
  const { language, setLanguage } = usePreferences();
  const { user, updateProfile } = useAuth();

  const toggle = () => {
    const next = language === "ta" ? "en" : "ta";
    setLanguage(next, { explicit: true });
    if (user) {
      updateProfile({ preferred_language: next }).catch(() => {});
    }
  };

  const styles =
    variant === "dark"
      ? "bg-white/15 hover:bg-white/25 text-white border border-white/25"
      : variant === "card"
      ? "bg-white dark:bg-slate-800 hover:bg-emerald-50 text-[#174D35] dark:text-emerald-200 border border-emerald-900/15"
      : "bg-[#E8F3EA] hover:bg-[#d4ebd9] text-[#174D35] border border-[#238653]/25";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={language === "ta" ? "Switch language to English" : "மொழியை தமிழாக மாற்றவும்"}
      className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-2xl text-xs font-extrabold transition-colors shrink-0 ${styles} ${className}`}
    >
      <Languages className="w-4 h-4 shrink-0" />
      <span>{language === "ta" ? "தமிழ் → EN" : "EN → தமிழ்"}</span>
    </button>
  );
}
