import React, { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  Tag,
  IndianRupee,
  LayoutGrid,
  ArrowLeft,
  Volume2,
  Languages,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import VoiceAssistant from "../components/VoiceAssistant";
import OfflineBanner from "../components/OfflineBanner";
import SaveAccountModal from "../components/SaveAccountModal";
import { speakAloud } from "../utils/farmerHelpers";

export default function FarmerLayout() {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showSaveModal, setShowSaveModal] = useState(false);

  const [langState, setLangState] = useState(
    () => localStorage.getItem("apg_lang") || user?.preferred_language || "ta"
  );
  const lang = user?.preferred_language || langState || "ta";

  const handleToggleLanguage = async () => {
    const nextLang = lang === "en" ? "ta" : "en";
    localStorage.setItem("apg_lang", nextLang);
    setLangState(nextLang);
    try {
      await updateProfile({ preferred_language: nextLang });
    } catch {
      // Offline/transient fallback already saved in localStorage
    }
  };

  const handleBack = () => {
    if (location.pathname === "/farmer") {
      navigate("/");
    } else {
      navigate(-1);
    }
  };

  const readPageHeader = () => {
    const msg =
      lang === "ta"
        ? "அக்ரிபிரைஸ் கார்டியன். இன்றைய மண்டி விலையை பார்க்க முகப்பு அல்லது விற்க பொத்தானை அழுத்தவும்."
        : "AgriPrice Guardian. Tap Sell to sell your crop in 3 easy taps, or check today's prices.";
    speakAloud(msg, lang);
  };

  const tabs = [
    { to: "/farmer", label: lang === "ta" ? "முகப்பு" : "Home", icon: Home, end: true },
    { to: "/farmer/sell", label: lang === "ta" ? "விற்க" : "Sell", icon: Tag },
    { to: "/farmer/prices", label: lang === "ta" ? "விலை" : "Prices", icon: IndianRupee },
    { to: "/farmer/more", label: lang === "ta" ? "மேலும்" : "More", icon: LayoutGrid },
  ];

  return (
    <div className="min-h-screen bg-[#F6F8F5] dark:bg-slate-950 text-[#1D2B24] dark:text-slate-100 flex flex-col pb-24">
      <OfflineBanner />

      {/* Clean Minimal Top Bar with Visible Back, 🔊, and Big Language Toggle */}
      <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-emerald-900/10 px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            aria-label={lang === "ta" ? "பின்" : "Back"}
            className="min-w-[48px] min-h-[48px] px-3 rounded-2xl bg-[#F6F8F5] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1 text-sm font-bold text-[#174D35] dark:text-emerald-300 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="hidden sm:inline">{lang === "ta" ? "பின்" : "Back"}</span>
          </button>

          <div className="min-w-0">
            <span className="font-extrabold text-sm sm:text-base text-[#174D35] dark:text-emerald-300 block truncate">
              {lang === "ta" ? "அக்ரிபிரைஸ்" : "AgriPrice"}
            </span>
            {user?.district && (
              <span className="text-[11px] text-slate-500 block truncate">{user.district}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {user?.is_guest && (
            <button
              type="button"
              onClick={() => setShowSaveModal(true)}
              className="min-h-[48px] px-3 rounded-2xl bg-[#E7A83E] text-[#1D2B24] text-xs font-extrabold flex items-center gap-1"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{lang === "ta" ? "சேமி" : "Save"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={readPageHeader}
            aria-label="Read aloud"
            className="w-12 h-12 rounded-full bg-[#E8F3EA] text-[#174D35] hover:bg-[#d5ebd9] flex items-center justify-center shrink-0"
          >
            <Volume2 className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={handleToggleLanguage}
            className="min-h-[48px] px-3.5 rounded-2xl bg-[#174D35] text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shrink-0"
          >
            <Languages className="w-4 h-4 text-[#E7A83E]" />
            <span>{lang === "ta" ? "EN" : "தமிழ்"}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 px-3 sm:px-6 py-4 max-w-4xl w-full mx-auto">
        <Outlet context={{ lang, handleToggleLanguage, openSaveModal: () => setShowSaveModal(true) }} />
      </main>

      {/* 4 Big Bottom Tabs (All Screen Sizes) */}
      <nav
        aria-label="Farmer navigation"
        className="fixed bottom-0 inset-x-0 z-40 bg-white dark:bg-slate-900 border-t-2 border-emerald-900/15 grid grid-cols-4 h-[74px] shadow-[0_-4px_16px_rgba(0,0,0,0.06)]"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-xs font-extrabold transition-colors min-h-[56px] ${
                  isActive
                    ? "bg-[#E8F3EA] text-[#174D35] border-t-4 border-[#238653]"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-50"
                }`
              }
            >
              <Icon className="w-6 h-6" />
              <span>{tab.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <VoiceAssistant />
      <SaveAccountModal open={showSaveModal} onClose={() => setShowSaveModal(false)} />
    </div>
  );
}
