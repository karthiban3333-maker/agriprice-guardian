import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  MapPin,
  Calculator,
  TrendingUp,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  BellRing,
  Sprout,
  Store,
  Sparkles,
  QrCode,
  Loader2,
  Navigation,
} from "lucide-react";
import PublicNavbar from "../../components/PublicNavbar";
import LandingHeroStatic from "../../components/LandingHeroStatic";
import WhatsAppShareButton from "../../components/WhatsAppShareButton";
import { useAuth } from "../../context/AuthContext";
import { DISTRICT_COORDS, getErrorMessage } from "../../utils/format";

export default function LandingPage() {
  const { startGuestSession } = useAuth();
  const navigate = useNavigate();
  const [guestDistrict, setGuestDistrict] = useState("Coimbatore");
  const [guestBusy, setGuestBusy] = useState(false);
  const [guestError, setGuestError] = useState("");

  const handleTryGuest = async (useGps = false) => {
    setGuestBusy(true);
    setGuestError("");
    const fallback = DISTRICT_COORDS[guestDistrict] || DISTRICT_COORDS.Coimbatore;
    let lat = fallback.lat;
    let lng = fallback.lng;

    if (useGps && typeof navigator !== "undefined" && navigator.geolocation) {
      try {
        const pos = await new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 4000 })
        );
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } catch {
        // Use district centroid cleanly if GPS denied
      }
    }

    try {
      await startGuestSession({
        full_name: "Guest Farmer",
        district: guestDistrict,
        preferred_language: "ta",
        latitude: lat,
        longitude: lng,
      });
      navigate("/farmer");
    } catch (err) {
      setGuestError(getErrorMessage(err));
    } finally {
      setGuestBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F5] text-[#1D2B24]">
      <PublicNavbar />

      {/* Hero Section */}
      <section className="bg-[#174D35] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#238653] text-xs font-semibold text-emerald-50 mb-4">
              Coimbatore &amp; Tamil Nadu Market Intelligence Pilot
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight tracking-tight">
              Protect Your Harvest Profit Before You Dispatch to a Mandi
            </h1>
            <p className="mt-4 text-base sm:text-lg text-emerald-100/90 leading-relaxed">
              இன்றைய மண்டி விலை, போக்குவரத்து கழித்த நிகர லாபம், மற்றும் அங்கீகரிக்கப்பட்ட வியாபாரிகளை எளிதாக ஒப்பிடுங்கள்.
            </p>

            {/* Primary Three-Role Entry Cards */}
            <div className="mt-7 grid sm:grid-cols-2 gap-3">
              <Link
                to="/login"
                className="flex items-center justify-between gap-3 px-5 py-4 rounded-2xl bg-[#E7A83E] text-[#1D2B24] font-extrabold text-base hover:bg-amber-400 transition-colors min-h-[60px]"
              >
                <span className="flex items-center gap-3">
                  <Sprout className="w-6 h-6 shrink-0" />
                  <span>
                    நான் விவசாயி
                    <span className="block text-xs font-bold opacity-80">I&apos;m a Farmer</span>
                  </span>
                </span>
                <ArrowRight className="w-5 h-5 shrink-0" />
              </Link>

              <Link
                to="/dealer/login"
                className="flex items-center justify-between gap-3 px-5 py-4 rounded-2xl bg-[#238653] text-white font-extrabold text-base hover:bg-emerald-600 transition-colors min-h-[60px]"
              >
                <span className="flex items-center gap-3">
                  <Store className="w-6 h-6 shrink-0" />
                  <span>
                    நான் மண்டி வியாபாரி
                    <span className="block text-xs font-semibold text-emerald-100">I&apos;m a Mandi Dealer</span>
                  </span>
                </span>
                <ArrowRight className="w-5 h-5 shrink-0" />
              </Link>
            </div>

            {/* Instant Guest Exploration Box */}
            <div className="mt-4 p-4 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-200 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#E7A83E]" /> உள்நுழையாமல் பார்க்க / Try without login
                </span>
                <select
                  aria-label="Select District"
                  value={guestDistrict}
                  onChange={(e) => setGuestDistrict(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-[#174D35] border border-white/30 text-xs font-semibold text-white"
                >
                  {Object.keys(DISTRICT_COORDS).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              {guestError && <p className="text-xs text-amber-200">{guestError}</p>}
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={guestBusy}
                  onClick={() => handleTryGuest(false)}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-white text-[#174D35] font-extrabold text-sm hover:bg-emerald-50 flex items-center justify-center gap-2 transition-colors"
                >
                  {guestBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                  <span>உள்நுழையாமல் பார்க்க • Try Without Login</span>
                </button>
                <button
                  type="button"
                  disabled={guestBusy}
                  onClick={() => handleTryGuest(true)}
                  title="Use GPS location"
                  className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Navigation className="w-4 h-4" /> GPS
                </button>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <WhatsAppShareButton label="WhatsApp Share" className="text-xs px-3.5 py-2 min-h-[40px]" />
              <Link
                to="/qr"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/25 text-white text-xs font-semibold hover:bg-white/10 min-h-[40px]"
              >
                <QrCode className="w-4 h-4" /> Printable QR Poster
              </Link>
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/25 text-white text-xs font-medium hover:bg-white/10 min-h-[40px]"
              >
                <ShieldCheck className="w-4 h-4" /> Admin Portal
              </Link>
            </div>
          </div>

          <div>
            <LandingHeroStatic />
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
