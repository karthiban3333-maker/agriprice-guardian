import React, { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Sprout, Menu, X } from "lucide-react";

export default function PublicNavbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-emerald-900/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#174D35] flex items-center justify-center">
            <Sprout className="w-5 h-5 text-[#E7A83E]" />
          </div>
          <div>
            <span className="font-bold text-lg text-[#174D35] tracking-tight">AgriPrice Guardian</span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#1D2B24]">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "text-[#238653] font-semibold" : "hover:text-[#238653]")}>
            Home
          </NavLink>
          <NavLink to="/about" className={({ isActive }) => (isActive ? "text-[#238653] font-semibold" : "hover:text-[#238653]")}>
            About Platform
          </NavLink>
          <NavLink to="/features" className={({ isActive }) => (isActive ? "text-[#238653] font-semibold" : "hover:text-[#238653]")}>
            Features
          </NavLink>
          <NavLink to="/qr" className={({ isActive }) => (isActive ? "text-[#238653] font-semibold" : "hover:text-[#238653]")}>
            QR Share
          </NavLink>
          <NavLink to="/dealer/login" className={({ isActive }) => (isActive ? "text-[#238653] font-semibold" : "hover:text-[#238653]")}>
            Mandi Dealer
          </NavLink>
          <NavLink to="/admin/login" className={({ isActive }) => (isActive ? "text-[#238653] font-semibold" : "text-slate-600 hover:text-[#174D35]")}>
            Admin Login
          </NavLink>
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <Link
            to="/login"
            className="px-4 py-2 rounded-xl text-sm font-semibold text-[#174D35] hover:bg-[#E8F3EA] transition-colors"
          >
            Farmer Login
          </Link>
          <Link
            to="/register"
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#238653] text-white hover:bg-[#174D35] transition-colors"
          >
            Register Free
          </Link>
        </div>

        <button onClick={() => setOpen(!open)} className="md:hidden p-2 rounded-xl border border-slate-200">
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden bg-white border-t border-slate-100 px-4 py-4 space-y-2">
          <Link to="/" onClick={() => setOpen(false)} className="block py-2 text-sm font-medium">Home</Link>
          <Link to="/about" onClick={() => setOpen(false)} className="block py-2 text-sm font-medium">About Platform</Link>
          <Link to="/features" onClick={() => setOpen(false)} className="block py-2 text-sm font-medium">Features</Link>
          <Link to="/login" onClick={() => setOpen(false)} className="block py-2 text-sm font-semibold text-[#238653]">Farmer Login</Link>
          <Link to="/register" onClick={() => setOpen(false)} className="block py-2 text-sm font-semibold text-[#174D35]">Farmer Registration</Link>
          <Link to="/admin/login" onClick={() => setOpen(false)} className="block py-2 text-sm text-slate-600">Administrator Login</Link>
        </div>
      )}
    </header>
  );
}
