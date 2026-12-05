import React, { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Sprout,
  MapPin,
  IndianRupee,
  Upload,
  CheckSquare,
  AlertTriangle,
  BellRing,
  FileBarChart,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Store,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import OfflineBanner from "../components/OfflineBanner";

const adminNav = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/farmers", label: "Farmer Management", icon: Users },
  { to: "/admin/dealers", label: "Mandi Dealers", icon: Store },
  { to: "/admin/crops", label: "Crop Management", icon: Sprout },
  { to: "/admin/mandis", label: "Mandi Management", icon: MapPin },
  { to: "/admin/prices", label: "Market Price Management", icon: IndianRupee },
  { to: "/admin/import", label: "CSV Data Import", icon: Upload },
  { to: "/admin/verification", label: "Data Verification", icon: CheckSquare },
  { to: "/admin/anomalies", label: "Anomaly Monitoring", icon: AlertTriangle },
  { to: "/admin/alerts", label: "Alert Monitoring", icon: BellRing },
  { to: "/admin/reports", label: "Reports", icon: FileBarChart },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/admin/login");
  };

  return (
    <div className="min-h-screen bg-[#F6F8F5] flex flex-col lg:flex-row">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#1D2B24] text-white flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="px-5 py-5 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#238653] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-[#E7A83E]" />
            </div>
            <div>
              <span className="font-bold text-base block leading-tight">AgriPrice</span>
              <span className="text-[11px] text-amber-300 font-medium">Admin Console</span>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 text-white/80">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {adminNav.map((item) => {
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
                      ? "bg-[#238653] text-white"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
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
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-white/10"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <OfflineBanner />
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-8 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-[#1D2B24]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <p className="text-xs font-semibold text-[#238653] uppercase tracking-wider">Administrator Portal</p>
              <h1 className="text-sm sm:text-base font-bold text-[#1D2B24]">{user?.full_name || "Admin"}</h1>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#E8F3EA] text-[#174D35]">
            Role: ADMIN
          </span>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
