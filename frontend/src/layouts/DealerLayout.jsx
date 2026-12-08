import React, { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Store,
  IndianRupee,
  Search,
  MessageSquare,
  UserCircle,
  LogOut,
  Menu,
  X,
  Languages,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getT } from "../utils/i18n";
import NotificationBell from "../components/NotificationBell";

export default function DealerLayout() {
  const { user, logout, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const lang = user?.preferred_language || "ta";
  const t = getT(lang);

  const navItems = [
    { to: "/dealer", label: t.dealerBids, icon: IndianRupee, end: true },
    { to: "/dealer/stock-search", label: t.dealerStockSearch, icon: Search },
    { to: "/dealer/interests", label: t.dealerInterests, icon: MessageSquare },
    { to: "/dealer/profile", label: t.dealerProfile, icon: UserCircle },
  ];

  const handleToggleLanguage = async () => {
    const nextLang = lang === "en" ? "ta" : "en";
    try {
      await updateProfile({ preferred_language: nextLang });
    } catch {
      // Ignore error
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/dealer/login");
  };

  return (
    <div className="min-h-screen bg-[#F6F8F5] text-[#1D2B24] flex flex-col lg:flex-row">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#174D35] text-white flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-5 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#238653] flex items-center justify-center">
              <Store className="w-5 h-5 text-[#E7A83E]" />
            </div>
            <div>
              <p className="font-bold text-sm leading-tight">{t.brand}</p>
              <span className="text-[11px] text-emerald-200">Mandi Dealer Portal</span>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 min-h-[44px] py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[#238653] text-white shadow-sm"
                      : "text-emerald-100/85 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">
          <button
            onClick={handleToggleLanguage}
            className="w-full flex items-center justify-between px-3.5 min-h-[44px] py-2 rounded-xl text-xs font-medium bg-white/10 hover:bg-white/15"
          >
            <span className="flex items-center gap-2">
              <Languages className="w-4 h-4 text-[#E7A83E]" />
              {lang === "en" ? "Switch to தமிழ்" : "Switch to English"}
            </span>
            <span className="uppercase font-bold text-[#E7A83E]">{lang}</span>
          </button>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 min-h-[44px] py-2.5 rounded-xl text-sm font-medium text-red-200 hover:bg-red-500/20"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.logout}</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 pb-16 lg:pb-0">
        <header className="sticky top-0 z-30 bg-white border-b border-emerald-900/10 px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-[#1D2B24]">
                {user?.full_name || "Mandi Dealer"}
              </h1>
              <p className="text-xs text-slate-500">
                {user?.district} • {user?.phone}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell role="dealer" />
            <span className="hidden sm:inline-flex px-3 py-1 rounded-full bg-[#E8F3EA] text-[#174D35] text-xs font-bold">
              Mandi Dealer
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-emerald-900/10 grid grid-cols-4 h-16">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-[10px] font-semibold ${
                  isActive ? "text-[#238653]" : "text-slate-500"
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[74px]">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
