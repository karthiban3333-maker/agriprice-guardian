import React, { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  MapPin,
  IndianRupee,
  GitCompare,
  TrendingUp,
  Calculator,
  AlertTriangle,
  BellRing,
  Bell,
  Sprout,
  UserCircle,
  LogOut,
  Menu,
  X,
  Languages,
  Sparkles,
  Moon,
  Sun,
  EyeOff,
  Truck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { usePreferences } from "../context/PreferencesContext";
import { getT } from "../utils/i18n";
import VoiceAssistant from "../components/VoiceAssistant";
import OfflineBanner from "../components/OfflineBanner";
import { MotionPage } from "../components/MotionPrimitives";

export default function FarmerLayout() {
  const { user, logout, updateProfile } = useAuth();
  const { darkMode, setDarkMode, reduceEffects, setReduceEffects } = usePreferences();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const lang = user?.preferred_language || "en";
  const t = getT(lang);

  const navItems = [
    { to: "/farmer", label: t.overview, icon: LayoutDashboard, end: true },
    { to: "/farmer/advisor", label: t.sellOrHoldAdvisor, icon: Sparkles },
    { to: "/farmer/nearby-mandis", label: t.nearbyMandis, icon: MapPin },
    { to: "/farmer/prices", label: t.marketPrices, icon: IndianRupee },
    { to: "/farmer/compare", label: t.priceComparison, icon: GitCompare },
    { to: "/farmer/predictions", label: t.aiPrediction, icon: TrendingUp },
    { to: "/farmer/calculator", label: t.profitCalculator, icon: Calculator },
    { to: "/farmer/glut-detection", label: t.glutDetection, icon: AlertTriangle },
    { to: "/farmer/alerts", label: t.myAlerts, icon: BellRing },
    { to: "/farmer/notifications", label: t.notifications, icon: Bell },
    { to: "/farmer/shared-transport", label: t.sharedTransport, icon: Truck },
    { to: "/farmer/crops", label: t.myCrops, icon: Sprout },
    { to: "/farmer/profile", label: t.profileSettings, icon: UserCircle },
  ];

  const mobileBottomItems = [
    { to: "/farmer", label: t.overview, icon: LayoutDashboard, end: true },
    { to: "/farmer/advisor", label: "Advisor", icon: Sparkles },
    { to: "/farmer/nearby-mandis", label: t.nearbyMandis, icon: MapPin },
    { to: "/farmer/calculator", label: t.profitCalculator, icon: Calculator },
    { to: "/farmer/notifications", label: t.notifications, icon: Bell },
  ];

  const handleToggleLanguage = async () => {
    const nextLang = lang === "en" ? "ta" : "en";
    try {
      await updateProfile({ preferred_language: nextLang });
    } catch {
      // Ignore transient error
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-[var(--apg-bg)] text-[var(--apg-text)] flex flex-col lg:flex-row">
      {/* Mobile/Tablet overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#174D35] text-white flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="px-5 py-5 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#238653] flex items-center justify-center">
              <Sprout className="w-5 h-5 text-[#E7A83E]" />
            </div>
            <div>
              <span className="font-bold text-base tracking-tight block leading-tight">AgriPrice</span>
              <span className="text-[11px] text-emerald-200/80 font-medium">Guardian • Farmer</span>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 text-white/80 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[#238653] text-white shadow-sm"
                      : "text-emerald-100/85 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-emerald-100 hover:bg-white/10 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 md:pb-0">
        <OfflineBanner />
        <header className="sticky top-0 z-30 bg-[var(--apg-surface)] border-b border-emerald-900/10 dark:border-emerald-200/10 px-4 lg:px-8 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
                {user?.district || "Coimbatore"} {user?.village ? `• ${user.village}` : ""}
              </p>
              <h1 className="text-sm sm:text-base font-bold truncate">
                {t.welcome}, {user?.full_name || "Farmer"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setReduceEffects(!reduceEffects)}
              className={`min-h-[40px] hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                reduceEffects
                  ? "bg-amber-50 border-amber-300 text-amber-900"
                  : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
              title={t.reduceEffects}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t.reduceEffects}</span>
            </button>
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              aria-label={t.darkMode}
              title={t.darkMode}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#E7A83E]" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={handleToggleLanguage}
              className="min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-semibold hover:bg-[#d8ecdc] transition-colors"
              title="Switch English / Tamil"
            >
              <Languages className="w-4 h-4" />
              <span>{lang === "en" ? "தமிழ்" : "English"}</span>
            </button>
            <NavLink
              to="/farmer/notifications"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-[#174D35] dark:text-emerald-300 hover:bg-[#E8F3EA]"
              title={t.notifications}
            >
              <Bell className="w-4 h-4" />
            </NavLink>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          <MotionPage>
            <Outlet />
          </MotionPage>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 flex md:hidden justify-around py-1.5 px-1">
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-medium min-w-0 ${
                  isActive ? "text-[#238653] font-semibold" : "text-slate-500"
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[64px]">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <VoiceAssistant />
    </div>
  );
}
