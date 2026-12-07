import React from "react";
import { useLocation } from "react-router-dom";
import { Volume2, Sprout } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";
import { useAuth } from "../context/AuthContext";

function speakWord(text, bcp47) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = bcp47;
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors on unsupported devices
  }
}

export default function LanguagePickerOverlay() {
  const { hasChosenLanguage, setLanguage } = usePreferences();
  const { user, updateProfile } = useAuth();
  const location = useLocation();

  // Keep dealer & admin workflows untouched on first load; show for farmer, public & login/register entry
  const isBackofficeRoute =
    location.pathname.startsWith("/dealer") || location.pathname.startsWith("/admin");

  if (hasChosenLanguage || isBackofficeRoute) {
    return null;
  }

  const pickLanguage = async (chosen) => {
    setLanguage(chosen, { explicit: true });
    if (user && user.preferred_language !== chosen) {
      updateProfile({ preferred_language: chosen }).catch(() => {});
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lang-picker-heading"
      className="fixed inset-0 z-[10000] bg-gradient-to-b from-[#174D35] via-[#1b5d3f] to-[#113928] text-white flex flex-col items-center justify-center p-5 overflow-y-auto"
    >
      <div className="w-full max-w-md space-y-7 text-center">
        <div className="w-16 h-16 mx-auto rounded-3xl bg-white/15 border border-white/20 flex items-center justify-center shadow-lg">
          <Sprout className="w-9 h-9 text-[#E7A83E]" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-[#E7A83E]">
            AgriPrice Guardian
          </p>
          <h1
            id="lang-picker-heading"
            className="text-2xl sm:text-3xl font-extrabold leading-snug text-white"
          >
            மொழியைத் தேர்வு செய்யுங்கள்
            <span className="block text-lg sm:text-xl font-bold text-emerald-100 mt-1.5">
              Choose your language
            </span>
          </h1>
        </div>

        <div className="space-y-4">
          <div className="relative flex items-stretch gap-2">
            <button
              type="button"
              onClick={() => pickLanguage("ta")}
              className="flex-1 min-h-[88px] px-6 py-4 rounded-3xl bg-[#E7A83E] text-[#1D2B24] hover:bg-amber-400 active:scale-[0.99] transition-all shadow-xl flex items-center justify-between text-left"
            >
              <div>
                <span className="block text-2xl sm:text-3xl font-extrabold">தமிழ்</span>
                <span className="block text-xs font-bold opacity-80 mt-0.5">
                  தமிழில் தொடர தட்டவும்
                </span>
              </div>
              <span className="text-2xl font-extrabold" aria-hidden="true">→</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                speakWord("தமிழ்", "ta-IN");
              }}
              aria-label="தமிழ் ஒலிக்கவும்"
              className="w-[72px] min-h-[88px] rounded-3xl bg-white/15 hover:bg-white/25 border border-white/25 flex flex-col items-center justify-center gap-1 shrink-0"
            >
              <Volume2 className="w-7 h-7 text-[#E7A83E]" />
              <span className="text-[11px] font-bold">🔊</span>
            </button>
          </div>

          <div className="relative flex items-stretch gap-2">
            <button
              type="button"
              onClick={() => pickLanguage("en")}
              className="flex-1 min-h-[88px] px-6 py-4 rounded-3xl bg-white text-[#174D35] hover:bg-emerald-50 active:scale-[0.99] transition-all shadow-xl flex items-center justify-between text-left"
            >
              <div>
                <span className="block text-2xl sm:text-3xl font-extrabold">English</span>
                <span className="block text-xs font-bold text-slate-600 mt-0.5">
                  Tap to continue in English
                </span>
              </div>
              <span className="text-2xl font-extrabold" aria-hidden="true">→</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                speakWord("English", "en-IN");
              }}
              aria-label="Speak English"
              className="w-[72px] min-h-[88px] rounded-3xl bg-white/15 hover:bg-white/25 border border-white/25 flex flex-col items-center justify-center gap-1 shrink-0"
            >
              <Volume2 className="w-7 h-7 text-white" />
              <span className="text-[11px] font-bold">🔊</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
