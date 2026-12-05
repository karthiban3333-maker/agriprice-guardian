import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Volume2, PhoneCall, MessageCircle, Ticket, ArrowRight, RefreshCw, Sparkles } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import {
  getCropEmoji,
  toPerKg,
  speakAloud,
  friendlyErrorMessage,
} from "../../utils/farmerHelpers";

export default function FarmerHomePage() {
  const { user } = useAuth();
  const lang = user?.preferred_language || localStorage.getItem("apg_lang") || "ta";

  const [overview, setOverview] = useState(null);
  const [acceptedSales, setAcceptedSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHome = async () => {
    setLoading(true);
    setError("");
    try {
      const [ovRes, intRes] = await Promise.all([
        api.get("/api/farmer/overview"),
        api.get("/api/farmer/interests").catch(() => ({ data: [] })),
      ]);
      setOverview(ovRes.data);
      const accepted = (intRes.data || []).filter((i) => i.status === "accepted");
      setAcceptedSales(accepted);
    } catch {
      setError(friendlyErrorMessage(lang));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHome();
  }, []);

  const firstName =
    user?.full_name && user.full_name !== "Guest Farmer"
      ? user.full_name.trim().split(/\s+/)[0]
      : lang === "ta"
      ? "நண்பரே"
      : "Friend";

  const prices = overview?.latest_crop_prices || [];

  const handleReadHome = () => {
    const greetingText =
      lang === "ta" ? `வணக்கம் ${firstName}. இன்றைய விலை நிலவரம்.` : `Hello ${firstName}. Today's crop prices.`;
    const firstPrice = prices[0]
      ? lang === "ta"
        ? ` ${prices[0].crop_name_ta || prices[0].crop_name} ஒரு கிலோ ${toPerKg(prices[0].modal_price)} ரூபாய்.`
        : ` ${prices[0].crop_name} is ${toPerKg(prices[0].modal_price)} rupees per kg.`
      : "";
    speakAloud(greetingText + firstPrice, lang);
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse" aria-busy="true">
        <div className="h-16 rounded-3xl bg-slate-200/70" />
        <div className="h-20 rounded-3xl bg-emerald-200/60" />
        <div className="grid sm:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-40 rounded-3xl bg-slate-200/70" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-3xl p-8 text-center border border-red-200 space-y-4">
        <p className="text-lg font-extrabold text-red-700">{error}</p>
        <button
          type="button"
          onClick={loadHome}
          className="inline-flex items-center gap-2 min-h-[56px] px-6 rounded-2xl bg-[#174D35] text-white font-extrabold text-base"
        >
          <RefreshCw className="w-5 h-5" />
          <span>{lang === "ta" ? "மீண்டும் முயற்சி" : "Try Again"}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Greeting + 🔊 */}
      <div className="flex items-center justify-between gap-3 bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-emerald-900/10 shadow-sm">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#174D35] dark:text-emerald-300">
          {lang === "ta" ? `வணக்கம், ${firstName}!` : `Welcome, ${firstName}!`}
        </h1>
        <button
          type="button"
          onClick={handleReadHome}
          aria-label="Speak greeting"
          className="w-14 h-14 rounded-full bg-[#E8F3EA] text-[#174D35] hover:bg-[#d5ebd9] flex items-center justify-center shrink-0 shadow-sm"
        >
          <Volume2 className="w-6 h-6" />
        </button>
      </div>

      {/* Accepted Sales Token Card on Top */}
      {acceptedSales.map((sale) => {
        const cleanWa = (sale.counterparty_phone || "").replace(/\D/g, "");
        const mandiName = sale.pickup_place || sale.mandi_name || "Mandi";
        const slotDate = sale.slot_date || "";
        const slotLabel = sale.slot_label || "6-8 AM";
        return (
          <div
            key={sale.id}
            className="rounded-3xl bg-[#174D35] text-white p-5 sm:p-6 shadow-md border-2 border-[#E7A83E] space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E7A83E] text-[#1D2B24] text-xs font-extrabold">
                  <Ticket className="w-4 h-4" />
                  {lang === "ta" ? `டோக்கன் #${sale.token_no || 1}` : `Token #${sale.token_no || 1}`}
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold pt-1">
                  {lang === "ta"
                    ? `${mandiName} மண்டிக்கு வாருங்கள்`
                    : `Come to ${mandiName}, ${slotLabel}, token ${sale.token_no || 1}`}
                </h2>
                <p className="text-sm text-emerald-100 font-semibold">
                  {slotDate} • {slotLabel} • {sale.crop_name_ta || sale.crop_name} ({sale.quantity_kg} kg)
                </p>
                {sale.dealer_business_name && (
                  <p className="text-xs text-emerald-200">{sale.dealer_business_name}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  speakAloud(
                    lang === "ta"
                      ? `${mandiName} மண்டிக்கு ${slotLabel} நேரத்தில் வாருங்கள். டோக்கன் எண் ${sale.token_no || 1}`
                      : `Come to ${mandiName}, ${slotLabel}, token ${sale.token_no || 1}`,
                    lang
                  )
                }
                className="w-12 h-12 rounded-full bg-white/15 text-white flex items-center justify-center shrink-0"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>

            {sale.counterparty_phone && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <a
                  href={`tel:${sale.counterparty_phone}`}
                  className="min-h-[56px] rounded-2xl bg-white text-[#174D35] font-extrabold text-sm flex items-center justify-center gap-2"
                >
                  <PhoneCall className="w-5 h-5" />
                  <span>{lang === "ta" ? "அழைக்க" : "Call"}</span>
                </a>
                <a
                  href={`https://wa.me/${cleanWa}`}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[56px] rounded-2xl bg-[#25D366] text-white font-extrabold text-sm flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-5 h-5" />
                  <span>WhatsApp</span>
                </a>
              </div>
            )}
          </div>
        );
      })}

      {/* Huge Green Sell CTA */}
      <Link
        to="/farmer/sell"
        className="w-full min-h-[82px] px-6 py-5 rounded-3xl bg-[#238653] hover:bg-[#174D35] text-white shadow-lg flex items-center justify-between gap-3 transition-colors"
      >
        <div className="flex items-center gap-3">
          <span className="text-3xl">🌾</span>
          <div>
            <span className="text-xl sm:text-2xl font-extrabold block">
              {lang === "ta" ? "விற்க வேண்டும்" : "I Want to Sell"}
            </span>
            <span className="text-xs text-emerald-100 font-semibold">
              {lang === "ta" ? "3 எளிய படிகளில் வியாபாரி காண்க" : "Find best buyer in 3 taps"}
            </span>
          </div>
        </div>
        <ArrowRight className="w-7 h-7 shrink-0" />
      </Link>

      {/* Today's Price (Per Kg) Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg sm:text-xl font-extrabold text-[#174D35] dark:text-emerald-300">
            {lang === "ta" ? "இன்றைய விலை (ஒரு கிலோ)" : "Today's Price (per kg)"}
          </h2>
          <Link to="/farmer/prices" className="text-xs font-bold text-[#238653] underline">
            {lang === "ta" ? "அனைத்தும் பார்" : "See all"}
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 gap-3.5">
          {prices.map((item) => {
            const perKg = toPerKg(item.modal_price);
            const cropLabel = lang === "ta" ? item.crop_name_ta || item.crop_name : item.crop_name;
            const mandiLabel = lang === "ta" ? item.mandi_name_ta || item.mandi_name : item.mandi_name;
            const adviceLabel = lang === "ta" ? item.advice_text_ta : item.advice_text_en;
            const isHold = item.advice_action === "HOLD";

            return (
              <div
                key={item.crop_id}
                className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-emerald-900/10 shadow-sm flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-4xl shrink-0" role="img" aria-label={cropLabel}>
                      {getCropEmoji(item.crop_name)}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-lg font-extrabold text-[#1D2B24] dark:text-white truncate">
                        {cropLabel}
                      </h3>
                      <p className="text-xs text-slate-500 truncate">{mandiLabel}</p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#174D35] dark:text-emerald-300">
                      ₹{perKg}
                    </span>
                    <span className="block text-xs font-bold text-slate-500">
                      {lang === "ta" ? "/கிலோ" : "/kg"}
                    </span>
                  </div>
                </div>

                {adviceLabel && (
                  <div
                    className={`px-3.5 py-2 rounded-2xl text-xs font-extrabold flex items-center gap-1.5 ${
                      isHold
                        ? "bg-amber-50 text-amber-900 border border-amber-200"
                        : "bg-[#E8F3EA] text-[#174D35]"
                    }`}
                  >
                    <Sparkles className="w-4 h-4 shrink-0 text-[#E7A83E]" />
                    <span>{adviceLabel}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
