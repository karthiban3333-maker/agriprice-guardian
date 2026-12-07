import React, { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Sprout, Menu, X } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";
import LanguageToggleButton from "./LanguageToggleButton";

export default function PublicNavbar() {
  const [open, setOpen] = useState(false);
  const { t } = usePreferences();

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-emerald-900/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#174D35] flex items-center justify-center shrink-0">
            <Sprout className="w-5 h-5 text-[#E7A83E]" />
          </div>
          <span className="font-bold text-base sm:text-lg text-[#174D35] dark:text-emerald-200 tracking-tight truncate">
            {t("brand")}
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-[#1D2B24] dark:text-slate-200">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "text-[#238653] font-semibold" : "hover:text-[#238653]")}>
            {t("navHome")}
          </NavLink>
          <NavLink to="/about" className={({ isActive }) => (isActive ? "text-[#238653] font-semibold" : "hover:text-[#238653]")}>
            {t("navAbout")}
          </NavLink>
          <NavLink to="/features" className={({ isActive }) => (isActive ? "text-[#238653] font-semibold" : "hover:text-[#238653]")}>
            {t("navFeatures")}
          </NavLink>
          <NavLink to="/qr" className={({ isActive }) => (isActive ? "text-[#238653] font-semibold" : "hover:text-[#238653]")}>
            {t("navQrShare")}
          </NavLink>
          <NavLink to="/dealer/login" className={({ isActive }) => (isActive ? "text-[#238653] font-semibold" : "hover:text-[#238653]")}>
            {t("navMandiDealer")}
          </NavLink>
          <NavLink to="/admin/login" className={({ isActive }) => (isActive ? "text-[#238653] font-semibold" : "text-slate-600 hover:text-[#174D35]")}>
            {t("navAdmin")}
          </NavLink>
        </nav>

        <div className="flex items-center gap-2">
          <LanguageToggleButton />
          <div className="hidden md:flex items-center gap-2">
            <Link
              to="/login"
              className="px-3.5 py-2 rounded-xl text-sm font-semibold text-[#174D35] hover:bg-[#E8F3EA] transition-colors"
            >
              {t("navFarmerLogin")}
            </Link>
            <Link
              to="/register"
              className="px-3.5 py-2 rounded-xl text-sm font-semibold bg-[#238653] text-white hover:bg-[#174D35] transition-colors"
            >
              {t("navRegisterFree")}
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-label={open ? t("close") : t("navMore")}
            className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-slate-200"
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="md:hidden bg-white dark:bg-slate-900 border-t border-slate-100 px-4 py-4 space-y-2">
          <Link to="/" onClick={() => setOpen(false)} className="block py-2 text-sm font-medium">{t("navHome")}</Link>
          <Link to="/farmer" onClick={() => setOpen(false)} className="block py-2 text-sm font-bold text-[#238653]">{t("tryWithoutLogin")}</Link>
          <Link to="/about" onClick={() => setOpen(false)} className="block py-2 text-sm font-medium">{t("navAbout")}</Link>
          <Link to="/features" onClick={() => setOpen(false)} className="block py-2 text-sm font-medium">{t("navFeatures")}</Link>
          <Link to="/login" onClick={() => setOpen(false)} className="block py-2 text-sm font-semibold text-[#238653]">{t("navFarmerLogin")}</Link>
          <Link to="/register" onClick={() => setOpen(false)} className="block py-2 text-sm font-semibold text-[#174D35]">{t("navRegisterFree")}</Link>
          <Link to="/dealer/login" onClick={() => setOpen(false)} className="block py-2 text-sm text-slate-600">{t("navMandiDealer")}</Link>
          <Link to="/admin/login" onClick={() => setOpen(false)} className="block py-2 text-sm text-slate-600">{t("navAdmin")}</Link>
        </div>
      )}
    </header>
  );
}
