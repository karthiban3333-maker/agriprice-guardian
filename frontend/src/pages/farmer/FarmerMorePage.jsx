import React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Sparkles,
  MapPin,
  Calculator,
  GitCompare,
  TrendingUp,
  BellRing,
  Bell,
  Package,
  Store,
  AlertTriangle,
  Truck,
  Sprout,
  UserCircle,
  LayoutDashboard,
  Moon,
  Sun,
  LogOut,
  LogIn,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { usePreferences } from "../../context/PreferencesContext";
import { Card } from "../../components/UI";
import FarmHeaderStrip from "../../components/FarmHeaderStrip";
import LanguageToggleButton from "../../components/LanguageToggleButton";

export default function FarmerMorePage() {
  const { user, logout } = useAuth();
  const { darkMode, setDarkMode, t } = usePreferences();
  const navigate = useNavigate();

  const tiles = [
    { to: "/farmer/advisor", label: t("sellOrHoldAdvisor"), icon: Sparkles },
    { to: "/farmer/nearby-mandis", label: t("nearbyMandis"), icon: MapPin },
    { to: "/farmer/calculator", label: t("profitCalculator"), icon: Calculator },
    { to: "/farmer/compare", label: t("compareMarkets"), icon: GitCompare },
    { to: "/farmer/predictions", label: t("pricePrediction"), icon: TrendingUp },
    { to: "/farmer/alerts", label: t("priceAlerts"), icon: BellRing },
    { to: "/farmer/notifications", label: t("notifications"), icon: Bell },
    { to: "/farmer/stock", label: t("myStock"), icon: Package },
    { to: "/farmer/best-buyers", label: t("bestBuyers"), icon: Store },
    { to: "/farmer/glut-detection", label: t("glutAlerts"), icon: AlertTriangle },
    { to: "/farmer/shared-transport", label: t("sharedTransport"), icon: Truck },
    { to: "/farmer/crops", label: t("myCrops"), icon: Sprout },
    { to: "/farmer/profile", label: t("profileSettings"), icon: UserCircle },
    { to: "/farmer/overview", label: t("farmerOverviewTitle"), icon: LayoutDashboard },
  ];

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="space-y-5">
      <FarmHeaderStrip
        photoKey="home"
        title={t("moreTitle")}
        subtitle={t("moreSubtitle")}
        speakText={`${t("moreTitle")}. ${t("moreSubtitle")}`}
        showBack
        backTo="/farmer"
        rightActions={<LanguageToggleButton variant="dark" />}
      />

      {/* Quick Settings Controls: Language, Dark Mode, Login/Logout */}
      <Card className="p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="flex items-center justify-between sm:justify-center">
          <LanguageToggleButton variant="card" className="w-full min-h-[56px]" />
        </div>

        <button
          type="button"
          onClick={() => setDarkMode(!darkMode)}
          className="min-h-[56px] px-4 rounded-2xl border border-emerald-900/15 bg-white dark:bg-slate-800 text-[#174D35] dark:text-emerald-200 text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-emerald-50"
        >
          {darkMode ? <Sun className="w-4 h-4 text-[#E7A83E]" /> : <Moon className="w-4 h-4" />}
          <span>{darkMode ? t("lightMode") : t("darkMode")}</span>
        </button>

        {user ? (
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[56px] px-4 rounded-2xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-extrabold flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>{t("logout")}</span>
          </button>
        ) : (
          <Link
            to="/login"
            className="min-h-[56px] px-4 rounded-2xl bg-[#174D35] hover:bg-[#238653] text-white text-xs font-extrabold flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4" />
            <span>{t("login")}</span>
          </Link>
        )}
      </Card>

      {/* 2-Column Grid of Big Icon Tiles */}
      <div className="grid grid-cols-2 gap-3">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <Link
              key={tile.to}
              to={tile.to}
              className="min-h-[88px] p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-900/10 dark:border-slate-700 shadow-sm hover:border-[#238653] hover:bg-[#E8F3EA]/50 flex flex-col justify-between gap-2 transition-colors"
            >
              <div className="w-10 h-10 rounded-xl bg-[#E8F3EA] dark:bg-emerald-900/50 text-[#238653] dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <span className="text-sm font-extrabold text-[#1D2B24] dark:text-slate-100 leading-snug">
                {tile.label}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
