import React from "react";
import { Link } from "react-router-dom";
import PublicNavbar from "../../components/PublicNavbar";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#F6F8F5] text-[#1D2B24]">
      <PublicNavbar />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div className="bg-white rounded-2xl p-8 border border-emerald-900/10 shadow-sm">
          <span className="text-xs font-bold uppercase tracking-wider text-[#238653]">About AgriPrice Guardian</span>
          <h1 className="text-3xl font-extrabold text-[#174D35] mt-2">
            Closing the Agricultural Market Information Gap
          </h1>
          <p className="mt-4 text-slate-700 leading-relaxed">
            Smallholder farmers often rely on intermediaries or outdated word-of-mouth quotes when deciding where and when to sell perishable crops like Tomato, Onion, and Banana, as well as staples like Paddy. Even when a distant market advertises a higher modal price, transportation costs and market oversupply can quietly erode net profits.
          </p>
          <p className="mt-4 text-slate-700 leading-relaxed">
            AgriPrice Guardian combines verified market price management, Haversine distance calculations, deterministic profit optimization, Scikit-learn Random Forest time-series forecasting, and Z-score market glut detection into one accessible web platform supporting English and Tamil.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl p-6 border border-emerald-900/10 shadow-sm">
            <h2 className="font-bold text-lg text-[#174D35]">Data Integrity &amp; Transparency</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Historical, recent, official AGMARKNET-compatible imports, and synthetic Coimbatore pilot records are clearly labeled. We never fabricate live exchange prices or live road traffic data.
            </p>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-emerald-900/10 shadow-sm">
            <h2 className="font-bold text-lg text-[#174D35]">Role-Separated Architecture</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Farmers access personalized crop intelligence, profit calculators, and alerts. Administrators manage master catalogs, validate CSV imports with Pandas, audit outliers, and monitor system alerts.
            </p>
          </div>
        </div>

        <div className="flex gap-3">
          <Link to="/register" className="px-5 py-3 rounded-xl bg-[#238653] text-white font-semibold text-sm hover:bg-[#174D35]">
            Get Started as a Farmer
          </Link>
          <Link to="/features" className="px-5 py-3 rounded-xl bg-white border border-slate-200 text-[#1D2B24] font-semibold text-sm hover:bg-slate-50">
            View All Features
          </Link>
        </div>
      </div>
    </div>
  );
}
