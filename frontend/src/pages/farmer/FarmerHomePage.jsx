import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  PhoneCall,
  MessageCircle,
  Tag,
  TrendingUp,
  CheckCircle2,
  Clock,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import api, { getCachedData, setCachedData } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { usePreferences } from "../../context/PreferencesContext";
import { formatDate, getErrorMessage } from "../../utils/format";
import { cropEmoji } from "../../utils/farmerHelpers";
import {
  formatPerKg,
  localizeCropName,
  localizeDowngradeReason,
  localizeGrade,
  localizeMandiName,
} from "../../utils/i18n";
import { Card } from "../../components/UI";
import FarmHeaderStrip from "../../components/FarmHeaderStrip";
import LanguageToggleButton from "../../components/LanguageToggleButton";
import FairPriceMeter from "../../components/FairPriceMeter";
import SpeakButton from "../../components/SpeakButton";

const CACHE_KEY = "apg_cached_home_overview";

export default function FarmerHomePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { language, t } = usePreferences();

  const [overview, setOverview] = useState(null);
  const [interests, setInterests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [wakingNotice, setWakingNotice] = useState(false);
  const [fromCache, setFromCache] = useState(false);
  const [error, setError] = useState("");
  const [respondingId, setRespondingId] = useState(null);

  const loadHome = async () => {
    setLoading(true);
    setError("");
    setFromCache(false);
    const wakeTimer = setTimeout(() => setWakingNotice(true), 3500);
    try {
      if (user) {
        const [ovRes, intRes] = await Promise.all([
          api.get("/api/farmer/overview"),
          api.get("/api/farmer/interests").catch(() => ({ data: [] })),
        ]);
        setOverview(ovRes.data);
        setInterests(intRes.data || []);
        setCachedData(CACHE_KEY, ovRes.data);
      } else {
        const pubRes = await api.get("/api/farmer/public-prices");
        setOverview(pubRes.data);
        setInterests([]);
        setCachedData(CACHE_KEY, pubRes.data);
      }
    } catch (err) {
      const cached = getCachedData(CACHE_KEY);
      if (cached) {
        setOverview(cached);
        setFromCache(true);
      } else {
        setError(getErrorMessage(err, language));
      }
    } finally {
      clearTimeout(wakeTimer);
      setWakingNotice(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHome();
  }, [user?.id]);

  const rawName = (user?.full_name || "").trim();
  const isNamedUser =
    Boolean(user) &&
    !user.is_guest &&
    Boolean(rawName) &&
    rawName.toLowerCase() !== "guest farmer";
  const firstName = isNamedUser ? rawName.split(/\s+/)[0] : "";
  const greeting = isNamedUser
    ? t("homeGreetingNamed", { name: firstName })
    : t("homeGreetingGuest");

  const acceptedInterest = interests.find((i) => i.status === "accepted" && i.quality_status !== "downgraded");
  const pendingDowngrade = interests.find((i) => i.quality_status === "downgraded");
  const prices = overview?.latest_crop_prices || [];

  const handleDowngradeDecision = async (interestId, decision) => {
    setRespondingId(interestId);
    try {
      await api.patch(`/api/farmer/interests/${interestId}/downgrade-response`, { decision });
      showToast(decision === "accept" ? t("yesAccept") : t("noDecline"));
      loadHome();
    } catch (err) {
      showToast(getErrorMessage(err, language), "error");
    } finally {
      setRespondingId(null);
    }
  };

  const getAdviceLine = (p) => {
    if (p.advice_action === "HOLD" && Number(p.advice_hold_days) > 0 && Number(p.advice_uplift_per_kg) > 0) {
      return t("homeWaitAdvice", {
        days: p.advice_hold_days,
        gain: Math.round(Number(p.advice_uplift_per_kg)),
      });
    }
    if (p.advice_action === "SELL_NOW") {
      return t("homeSellTodayAdvice");
    }
    if (language === "en" && p.advice_text_en) return p.advice_text_en;
    if (language === "ta" && p.advice_text_ta) return p.advice_text_ta;
    return null;
  };

  return (
    <div className="space-y-5">
      <FarmHeaderStrip
        photoKey="home"
        title={greeting}
        subtitle={t("homeHeaderSubtitle")}
        speakText={`${greeting}. ${t("homeHeaderSubtitle")}`}
        showBack
        backTo="/"
        rightActions={<LanguageToggleButton variant="dark" />}
      />

      {fromCache && (
        <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs font-bold flex items-center justify-between gap-2">
          <span>
            <span className="inline-block px-2 py-0.5 rounded-lg bg-[#E7A83E] text-[#1D2B24] mr-2">
              {t("cachedPriceBadge")}
            </span>
            {t("cachedNotice")}
          </span>
          <button
            type="button"
            onClick={loadHome}
            className="px-3 py-1.5 rounded-xl bg-[#174D35] text-white text-xs font-bold shrink-0"
          >
            {t("retry")}
          </button>
        </div>
      )}

      {/* Quality Downgrade Decision Card (when pending) + Fair Price Meter beside it */}
      {pendingDowngrade && (
        <div className="grid lg:grid-cols-2 gap-4 items-start">
          <Card className="p-4 sm:p-5 bg-amber-50/90 dark:bg-amber-950/40 border-2 border-[#E7A83E] space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-6 h-6 text-[#C68618] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-[#1D2B24] dark:text-amber-100">
                    {t("homeDowngradeTitle")}
                  </h3>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-1 leading-snug">
                    {t("homeDowngradeQuestion", {
                      crop: localizeCropName(
                        { name: pendingDowngrade.crop_name, name_ta: pendingDowngrade.crop_name_ta },
                        language
                      ),
                      oldGrade: localizeGrade(pendingDowngrade.farmer_grade, language),
                      newGrade: localizeGrade(pendingDowngrade.final_grade, language),
                      price: Math.round(Number(pendingDowngrade.final_price || 0) / 100),
                    })}
                  </p>
                  {pendingDowngrade.downgrade_reason && (
                    <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 mt-1">
                      {t("homeDowngradeReason", {
                        reason: localizeDowngradeReason(pendingDowngrade.downgrade_reason, language),
                      })}
                    </p>
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {t("homeDowngradeRefuseSafe")}
                  </p>
                </div>
              </div>
              <SpeakButton
                text={t("homeDowngradeQuestion", {
                  crop: localizeCropName(
                    { name: pendingDowngrade.crop_name, name_ta: pendingDowngrade.crop_name_ta },
                    language
                  ),
                  oldGrade: localizeGrade(pendingDowngrade.farmer_grade, language),
                  newGrade: localizeGrade(pendingDowngrade.final_grade, language),
                  price: Math.round(Number(pendingDowngrade.final_price || 0) / 100),
                })}
                size="sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={respondingId === pendingDowngrade.id}
                onClick={() => handleDowngradeDecision(pendingDowngrade.id, "accept")}
                className="min-h-[60px] rounded-2xl bg-[#238653] text-white font-extrabold text-base hover:bg-[#174D35] disabled:opacity-60"
              >
                {t("yesAccept")}
              </button>
              <button
                type="button"
                disabled={respondingId === pendingDowngrade.id}
                onClick={() => handleDowngradeDecision(pendingDowngrade.id, "reject")}
                className="min-h-[60px] rounded-2xl bg-white dark:bg-slate-800 border-2 border-red-300 text-red-700 dark:text-red-300 font-extrabold text-base hover:bg-red-50 disabled:opacity-60"
              >
                {t("noDecline")}
              </button>
            </div>
          </Card>

          {pendingDowngrade.crop_id && (
            <div className="space-y-1.5">
              <p className="text-xs font-extrabold text-[#174D35] dark:text-emerald-200 px-1">
                {t("homeMarketRefLabel")}
              </p>
              <FairPriceMeter cropId={pendingDowngrade.crop_id} />
            </div>
          )}
        </div>
      )}

      {/* Accepted Deal / Mandi Drop Token Card */}
      {acceptedInterest && (
        <Card className="p-4 sm:p-5 bg-[#E8F3EA] dark:bg-emerald-950/60 border-2 border-[#238653] space-y-3">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-6 h-6 text-[#238653] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-base sm:text-lg font-extrabold text-[#174D35] dark:text-emerald-200 leading-snug">
                {t("homeTokenFormat", {
                  mandi: localizeMandiName(
                    acceptedInterest.mandi_name || acceptedInterest.pickup_place || "",
                    language
                  ),
                  date: acceptedInterest.slot_date
                    ? formatDate(acceptedInterest.slot_date, language)
                    : t("homeTokenNoSlot"),
                  slot: acceptedInterest.slot_label || t("homeTokenNoSlot"),
                  token: acceptedInterest.token_no || "—",
                })}
              </p>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-1">
                {acceptedInterest.dealer_business_name} • {localizeCropName(acceptedInterest.crop_name, language)}
              </p>
            </div>
          </div>

          {acceptedInterest.counterparty_phone && (
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={`tel:${acceptedInterest.counterparty_phone}`}
                className="min-h-[56px] rounded-2xl bg-[#174D35] text-white font-extrabold text-sm flex items-center justify-center gap-2 hover:bg-[#238653]"
              >
                <PhoneCall className="w-5 h-5" />
                <span>{t("callDealer")}</span>
              </a>
              <a
                href={`https://wa.me/91${String(acceptedInterest.counterparty_phone).replace(/\D/g, "").slice(-10)}`}
                target="_blank"
                rel="noreferrer"
                className="min-h-[56px] rounded-2xl bg-[#25D366] text-white font-extrabold text-sm flex items-center justify-center gap-2 hover:bg-[#1fb857]"
              >
                <MessageCircle className="w-5 h-5" />
                <span>{t("whatsappDealer")}</span>
              </a>
            </div>
          )}
        </Card>
      )}

      {/* Huge Primary Sell CTA */}
      <Link
        to="/farmer/sell"
        className="w-full min-h-[76px] px-5 py-4 rounded-3xl bg-[#238653] hover:bg-[#174D35] active:scale-[0.99] text-white shadow-md flex items-center justify-between gap-3 transition-all"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-[#E7A83E] text-[#1D2B24] flex items-center justify-center shrink-0">
            <Tag className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <span className="block text-xl sm:text-2xl font-extrabold leading-tight">
              {t("homeSellBigBtn")}
            </span>
            <span className="block text-xs sm:text-sm text-emerald-100 mt-0.5">
              {t("homeSellBigSub")}
            </span>
          </div>
        </div>
        <span className="text-2xl font-extrabold shrink-0" aria-hidden="true">→</span>
      </Link>

      {/* Today's Crop Prices (per kg) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg sm:text-xl font-extrabold text-[#174D35] dark:text-emerald-200">
            {t("homeTodayPricesTitle")}
          </h2>
          <Link
            to="/farmer/prices"
            className="min-h-[44px] inline-flex items-center px-3 rounded-xl text-xs sm:text-sm font-bold text-[#238653] hover:bg-[#E8F3EA]"
          >
            {t("homeViewAllPrices")} →
          </Link>
        </div>

        {loading ? (
          <Card className="p-6 text-center space-y-3">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#174D35]">
              <Clock className="w-5 h-5 animate-spin text-[#E7A83E]" />
              <span>{wakingNotice ? t("serverWaking") : t("loadingText")}</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-3 animate-pulse">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
              ))}
            </div>
          </Card>
        ) : error ? (
          <Card className="p-6 text-center space-y-3 border-red-200 bg-red-50/40">
            <p className="text-sm font-semibold text-red-800">{error}</p>
            <button
              type="button"
              onClick={loadHome}
              className="min-h-[52px] px-5 rounded-2xl bg-[#174D35] text-white text-sm font-extrabold inline-flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" /> {t("retry")}
            </button>
          </Card>
        ) : prices.length === 0 ? (
          <Card className="p-6 text-center text-sm text-slate-600">{t("homeNoPrices")}</Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {prices.map((p) => {
              const adviceLine = getAdviceLine(p);
              const priceKg = formatPerKg(p.modal_price, language);
              return (
                <Card
                  key={`${p.crop_id}-${p.mandi_id}`}
                  className="p-4 flex flex-col justify-between gap-2.5 border border-emerald-900/10"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-3xl leading-none shrink-0" aria-hidden="true">
                        {cropEmoji(p.crop_name)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-base sm:text-lg font-extrabold text-[#1D2B24] dark:text-white truncate">
                          {localizeCropName({ name: p.crop_name, name_ta: p.crop_name_ta }, language)}
                        </p>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                          {localizeMandiName(p.mandi_name, language)}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-xl sm:text-2xl font-extrabold text-[#238653] dark:text-emerald-300 leading-none">
                        {priceKg}
                      </p>
                    </div>
                  </div>

                  {adviceLine && (
                    <div className="px-3 py-2 rounded-xl bg-[#E8F3EA] dark:bg-emerald-900/40 text-xs font-bold text-[#174D35] dark:text-emerald-200 flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 shrink-0 text-[#238653]" />
                      <span>{adviceLine}</span>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
