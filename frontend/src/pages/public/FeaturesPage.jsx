import React from "react";
import { Link } from "react-router-dom";
import {
  MapPin,
  IndianRupee,
  GitCompare,
  Calculator,
  TrendingUp,
  AlertTriangle,
  BellRing,
  Upload,
  CheckSquare,
  Languages,
} from "lucide-react";
import PublicNavbar from "../../components/PublicNavbar";

const featureList = [
  { icon: MapPin, title: "Interactive Nearby Mandi Map", desc: "Leaflet + OpenStreetMap view with straight-line Haversine distance and green/yellow/red/grey market indicators." },
  { icon: IndianRupee, title: "Normalized Market Price Explorer", desc: "Search and filter verified wholesale prices normalized to INR per quintal with clear source & date labels." },
  { icon: GitCompare, title: "Net-Return Price Comparison", desc: "Compares multiple mandis side-by-side and ranks them by estimated net return instead of raw modal price alone." },
  { icon: Calculator, title: "Profit Calculator", desc: "Computes Gross Value, Transport Expense, Other Expenses, Estimated Net Return, and Net per Quintal." },
  { icon: TrendingUp, title: "AI Price Forecasting (3-Day & 7-Day)", desc: "Scikit-learn RandomForestRegressor using strictly past lag features and chronological validation, with Moving Average fallback." },
  { icon: AlertTriangle, title: "Market Glut Detection", desc: "Z-score anomaly monitoring over historical arrivals and modal prices to issue Potential Market Oversupply Warnings." },
  { icon: BellRing, title: "Deduplicated Price Alerts", desc: "5 alert conditions (target reached, rises above, drops below, % rise, better net return) with automatic deduplication." },
  { icon: Upload, title: "Admin Pandas CSV Import", desc: "Validates schemas, normalizes commodity/mandi names, prevents silent overwrites, and flags unusual price jumps." },
  { icon: CheckSquare, title: "Verification & Audit Trail", desc: "Administrators verify, reject, or correct price records with full audit timestamps before publishing to farmers." },
  { icon: Languages, title: "English & Tamil Support", desc: "Bilingual labels for essential farmer workflows so local growers can navigate comfortably." },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-[#F6F8F5] text-[#1D2B24]">
      <PublicNavbar />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="max-w-2xl mb-10">
          <span className="text-xs font-bold uppercase tracking-wider text-[#238653]">Platform Capabilities</span>
          <h1 className="text-3xl font-extrabold text-[#174D35] mt-2">
            Built End-to-End for Smarter Agricultural Selling
          </h1>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {featureList.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="bg-white rounded-2xl p-6 border border-emerald-900/10 shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-[#E8F3EA] text-[#238653] flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-base text-[#1D2B24]">{f.title}</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex gap-3">
          <Link to="/login" className="px-5 py-3 rounded-xl bg-[#174D35] text-white font-semibold text-sm hover:bg-[#238653]">
            Sign In to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
