import React from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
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
  Languages,
  LogOut,
  Volume2,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { speakAloud } from "../../utils/farmerHelpers";

export default function FarmerMorePage() {
  const { logout } = useAuth();
  const { lang, handleToggleLanguage } = useOutletContext();
  const navigate = useNavigate();

  const tiles = [
    { to: "/farmer/overview", icon: LayoutDashboard, ta: "முழு விவரம்", en: "Full Dashboard" },
    { to: "/farmer/advisor", icon: Sparkles, ta: "இன்று விற்கலாமா?", en: "Sell or Hold" },
    { to: "/farmer/nearby-mandis", icon: MapPin, ta: "அருகில் சந்தைகள்", en: "Nearby Mandis" },
    { to: "/farmer/calculator", icon: Calculator, ta: "லாப கணக்கு", en: "Profit Calculator" },
    { to: "/farmer/compare", icon: GitCompare, ta: "சந்தை ஒப்பீடு", en: "Compare Mandis" },
    { to: "/farmer/predictions", icon: TrendingUp, ta: "எதிர்கால விலை", en: "Price Forecast" },
    { to: "/farmer/alerts", icon: BellRing, ta: "விலை எச்சரிக்கை", en: "Price Alerts" },
    { to: "/farmer/notifications", icon: Bell, ta: "அறிவிப்புகள்", en: "Notifications" },
    { to: "/farmer/stock", icon: Package, ta: "என் சரக்கு", en: "My Stock" },
    { to: "/farmer/best-buyers", icon: Store, ta: "வாங்குபவர்கள்", en: "Best Buyers" },
    { to: "/farmer/glut-detection", icon: AlertTriangle, ta: "அதிக வரத்து", en: "Oversupply Check" },
    { to: "/farmer/shared-transport", icon: Truck, ta: "பகிர்வு வாகனம்", en: "Shared Transport" },
    { to: "/farmer/crops", icon: Sprout, ta: "என் பயிர்கள்", en: "My Crops" },
    { to: "/farmer/profile", icon: UserCircle, ta: "சுயவிவரம்", en: "Profile" },
  ];

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-[#174D35] dark:text-emerald-300">
          {lang === "ta" ? "மேலும் கருவிகள்" : "More Tools"}
        </h1>
        <button
          type="button"
          onClick={() =>
            speakAloud(
              lang === "ta" ? "கூடுதல் வசதிகள் மற்றும் அமைப்புகள்." : "All additional tools and settings.",
              lang
            )
          }
          className="w-12 h-12 rounded-full bg-[#E8F3EA] text-[#174D35] flex items-center justify-center"
        >
          <Volume2 className="w-5 h-5" />
        </button>
      </div>

      {/* 2-Column Grid of Big Icon Tiles */}
      <div className="grid grid-cols-2 gap-3.5">
        {tiles.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="min-h-[96px] p-4 rounded-3xl bg-white dark:bg-slate-900 border border-emerald-900/10 shadow-sm hover:border-[#238653] hover:bg-[#E8F3EA]/40 flex flex-col items-center justify-center text-center gap-2 transition-colors"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#E8F3EA] text-[#238653] flex items-center justify-center">
                <Icon className="w-6 h-6" />
              </div>
              <span className="text-sm sm:text-base font-extrabold text-[#1D2B24] dark:text-white leading-snug">
                {lang === "ta" ? item.ta : item.en}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Big Language & Logout Buttons */}
      <div className="grid sm:grid-cols-2 gap-3 pt-2">
        <button
          type="button"
          onClick={handleToggleLanguage}
          className="min-h-[60px] px-5 rounded-2xl bg-[#174D35] text-white font-extrabold text-base flex items-center justify-center gap-2"
        >
          <Languages className="w-5 h-5 text-[#E7A83E]" />
          <span>{lang === "ta" ? "Switch to English" : "தமிழுக்கு மாற்று"}</span>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="min-h-[60px] px-5 rounded-2xl bg-red-50 border border-red-200 text-red-700 font-extrabold text-base flex items-center justify-center gap-2 hover:bg-red-100"
        >
          <LogOut className="w-5 h-5" />
          <span>{lang === "ta" ? "வெளியேறு • Logout" : "Logout"}</span>
        </button>
      </div>
    </div>
  );
}
