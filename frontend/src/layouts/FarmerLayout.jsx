import React, { useState } from "react";
import { NavLink, Outlet, Link, useNavigate } from "react-router-dom";
import {
  Home,
  Tag,
  IndianRupee,
  LayoutGrid,
  Sprout,
  UserCheck,
  LogIn,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { usePreferences } from "../context/PreferencesContext";
import OfflineBanner from "../components/OfflineBanner";
import VoiceAssistant from "../components/VoiceAssistant";
import SaveAccountModal from "../components/SaveAccountModal";
import LanguageToggleButton from "../components/LanguageToggleButton";
import NotificationBell from "../components/NotificationBell";

export default function FarmerLayout() {
  const { user, refreshMe } = useAuth();
  const { t } = usePreferences();
  const navigate = useNavigate();
  const [showSaveModal, setShowSaveModal] = useState(false);

  const tabs = [
    { to: "/farmer", label: t("navHome"), icon: Home, end: true },
    { to: "/farmer/sell", label: t("navSell"), icon: Tag },
    { to: "/farmer/prices", label: t("navPrices"), icon: IndianRupee },
    { to: "/farmer/more", label: t("navMore"), icon: LayoutGrid },
  ];

  const isGuestUser = !user || user.is_guest;

  return (
    <div className="min-h-screen bg-[#F6F8F5] dark:bg-slate-950 text-[#1D2B24] dark:text-slate-100 flex flex-col">
      <OfflineBanner />

      <SaveAccountModal
        open={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        onSaved={() => refreshMe().catch(() => { })}
      />

      {/* Slim Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-emerald-900/10 dark:border-emerald-200/10 px-3 sm:px-6 flex items-center justify-between gap-2">
        <Link to="/farmer" className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#174D35] flex items-center justify-center shrink-0">
            <Sprout className="w-4 h-4 text-[#E7A83E]" />
          </div>
          <span className="font-extrabold text-sm sm:text-base text-[#174D35] dark:text-emerald-200 truncate">
            {t("brand")}
          </span>
        </Link>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <LanguageToggleButton />
          <NotificationBell role="farmer" />

          {!user ? (
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="min-h-[44px] px-3 py-1.5 rounded-2xl bg-[#174D35] text-white text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-[#238653]"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t("login")}</span>
            </button>
          ) : isGuestUser ? (
            <button
              type="button"
              onClick={() => setShowSaveModal(true)}
              className="min-h-[44px] px-3 py-1.5 rounded-2xl bg-[#E7A83E] text-[#1D2B24] text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-amber-400"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t("savePhoneBtn")}</span>
              <span className="sm:hidden">{t("quickGuestChip")}</span>
            </button>
          ) : (
            <span className="hidden sm:inline-block text-xs font-bold px-3 py-1.5 rounded-xl bg-[#E8F3EA] text-[#174D35] dark:bg-emerald-900/40 dark:text-emerald-200">
              {user.full_name}
            </span>
          )}
        </div>
      </header>

      {/* Main Content Area padded above bottom tabs */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-3 sm:px-5 pt-4 pb-28">
        <Outlet />
      </main>

      {/* 4 Big Bottom Tabs on ALL screen sizes */}
      <nav
        aria-label={t("navMore")}
        className="fixed bottom-0 inset-x-0 z-40 bg-white dark:bg-slate-900 border-t-2 border-emerald-900/15 dark:border-emerald-200/15 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]"
      >
        <div className="max-w-3xl mx-auto grid grid-cols-4 h-[72px] px-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 rounded-2xl mx-0.5 my-1 text-xs font-extrabold transition-colors min-h-[56px] ${isActive
                    ? "bg-[#E8F3EA] dark:bg-emerald-900/50 text-[#174D35] dark:text-emerald-200"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`
                }
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="truncate max-w-full px-1">{tab.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Floating Voice Assistant above bottom tabs */}
      <VoiceAssistant />
    </div>
  );
}
