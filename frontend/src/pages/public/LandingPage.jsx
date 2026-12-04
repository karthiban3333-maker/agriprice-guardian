import React from "react";
import { Link } from "react-router-dom";
import {
  MapPin,
  Calculator,
  TrendingUp,
  AlertTriangle,
  BellRing,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import PublicNavbar from "../../components/PublicNavbar";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#F6F8F5] text-[#1D2B24]">
      <PublicNavbar />

      {/* Hero Section */}
      <section className="bg-[#174D35] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#238653] text-xs font-semibold text-emerald-50 mb-5">
              Coimbatore &amp; Tamil Nadu Market Intelligence Pilot
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight tracking-tight">
              Protect Your Harvest Profit Before You Dispatch to a Mandi
            </h1>
            <p className="mt-5 text-base sm:text-lg text-emerald-100/90 leading-relaxed">
              Farmers frequently lose 10–25% of potential income by selling at the nearest market without visibility into nearby mandi rates, transport deductions, or sudden oversupply. AgriPrice Guardian turns market records into clear net-return decisions.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#E7A83E] text-[#1D2B24] font-bold text-sm hover:bg-amber-400 transition-colors"
              >
                Register as Farmer <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#238653] text-white font-semibold text-sm hover:bg-emerald-600 transition-colors"
              >
                Farmer Login
              </Link>
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-white/25 text-white font-medium text-sm hover:bg-white/10 transition-colors"
              >
                <ShieldCheck className="w-4 h-4" /> Admin Portal
              </Link>
            </div>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#E7A83E]">
              Decision Intelligence — Not Just Raw Price Tables
            </h2>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {[
                { title: "Net-Return Ranking", desc: "Ranks mandis after deducting transport & mandi expenses." },
                { title: "Interactive Mandi Map", desc: "Haversine straight-line distance & color-coded markets." },
                { title: "AI Price Forecasting", desc: "RandomForest lag model + Moving Average fallback." },
                { title: "Oversupply Warnings", desc: "Z-score detection on arrival surges & price drops." },
              ].map((card) => (
                <div key={card.title} className="bg-[#123D2A] rounded-xl p-4 border border-white/10">
                  <p className="font-semibold text-sm text-white">{card.title}</p>
                  <p className="text-xs text-emerald-100/80 mt-1">{card.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#174D35]">How AgriPrice Guardian Works</h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Built for smallholder farmers and market administrators in English &amp; Tamil.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              step: "01",
              title: "Select Crops & Location",
              desc: "Choose your crops (Tomato, Onion, Banana, Paddy) and district or GPS coordinates to discover nearby regulated mandis.",
              icon: MapPin,
            },
            {
              step: "02",
              title: "Compare Net Returns & AI Trends",
              desc: "Calculate estimated net profit after transport costs, inspect 3-day/7-day forecasts, and check Z-score oversupply alerts.",
              icon: Calculator,
            },
            {
              step: "03",
              title: "Get Triggered Price Alerts",
              desc: "Set target price or net-return thresholds and receive instant deduplicated in-app notifications when verified prices match.",
              icon: BellRing,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="bg-white rounded-2xl p-6 border border-emerald-900/10 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-xl bg-[#E8F3EA] text-[#238653] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-slate-400">STEP {item.step}</span>
                </div>
                <h3 className="text-lg font-bold text-[#1D2B24]">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="bg-white border-y border-emerald-900/10 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl font-bold text-[#174D35]">Platform Highlights</h2>
              <p className="text-sm text-slate-600 mt-1">Verified data workflows for farmers and administrators.</p>
            </div>
            <Link to="/features" className="text-sm font-semibold text-[#238653] hover:underline flex items-center gap-1">
              Explore all features <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { icon: MapPin, title: "OpenStreetMap Mandi Finder", text: "Color-coded market markers with straight-line distance & prices." },
              { icon: TrendingUp, title: "RandomForest Forecasts", text: "Chronological lag features with MAE reporting & baseline fallback." },
              { icon: AlertTriangle, title: "Glut Anomaly Warnings", text: "Detects high arrival surges paired with falling modal prices." },
              { icon: CheckCircle2, title: "Admin Data Verification", text: "Pandas CSV validation, outlier flagging & audit trail history." },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="p-5 rounded-2xl bg-[#F6F8F5] border border-emerald-900/10">
                  <Icon className="w-6 h-6 text-[#238653] mb-3" />
                  <h3 className="font-bold text-sm text-[#1D2B24]">{f.title}</h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{f.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <p>© 2026 AgriPrice Guardian — Coimbatore &amp; Tamil Nadu Market Intelligence Pilot.</p>
        <div className="flex gap-4">
          <Link to="/about" className="hover:text-[#174D35]">About</Link>
          <Link to="/features" className="hover:text-[#174D35]">Features</Link>
          <Link to="/login" className="hover:text-[#174D35]">Farmer Login</Link>
          <Link to="/admin/login" className="hover:text-[#174D35]">Admin Login</Link>
        </div>
      </footer>
    </div>
  );
}
