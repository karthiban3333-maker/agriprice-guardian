import React, { useEffect, useState } from "react";
import {
  Sparkles,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Clock,
  CloudRain,
  AlertTriangle,
  Info,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getT } from "../../utils/i18n";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, LoadingState, ErrorState } from "../../components/UI";

export default function SellOrHoldAdvisorPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const lang = user?.preferred_language || "en";
  const t = getT(lang);

  const [crops, setCrops] = useState([]);
  const [cropId, setCropId] = useState("");
  const [quantity, setQuantity] = useState(20);
  const [storageCost, setStorageCost] = useState(5);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [whyOpen, setWhyOpen] = useState(true);

  useEffect(() => {
    api
      .get("/api/crops")
      .then((res) => {
        setCrops(res.data);
        if (res.data.length > 0) setCropId(res.data[0].id);
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const runAdvisor = async (e) => {
    if (e) e.preventDefault();
    if (!cropId) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await api.post("/api/advisor/recommend", {
        crop_id: cropId,
        quantity_quintals: Number(quantity),
        storage_cost_per_quintal_per_day: Number(storageCost) || 0,
      });
      setResult(res.data);
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (cropId) runAdvisor();
  }, [cropId]);

  if (loading) return <LoadingState />;

  const confidenceColor = {
    High: "bg-[#E8F3EA] text-[#174D35]",
    Medium: "bg-amber-50 text-amber-800",
    Low: "bg-red-50 text-red-700",
  };

  const timelineData = (result?.timeline || []).filter((item) => item.available);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#174D35] dark:text-emerald-300 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#E7A83E]" /> {t.sellOrHoldAdvisor}
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{t.advisorSubtitle}</p>
      </div>

      <Card className="p-5">
        <form onSubmit={runAdvisor} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">Crop</label>
            <select
              value={cropId}
              onChange={(e) => setCropId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white dark:bg-slate-800 dark:border-slate-700"
            >
              {crops.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === "ta" && c.name_ta ? `${c.name_ta} (${c.name})` : c.name} — {c.variety}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Quantity (Quintals)
            </label>
            <input
              type="number"
              min={1}
              step="0.5"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm dark:bg-slate-800 dark:border-slate-700"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              {t.storageCostLabel}
            </label>
            <input
              type="number"
              min={0}
              step="1"
              value={storageCost}
              onChange={(e) => setStorageCost(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm dark:bg-slate-800 dark:border-slate-700"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#238653] text-white font-bold text-sm hover:bg-[#174D35] disabled:opacity-60 flex items-center justify-center gap-2 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            <span>{submitting ? "Analyzing..." : t.getRecommendation}</span>
          </button>
        </form>
      </Card>

      {error && <ErrorState message={error} onRetry={runAdvisor} />}

      {submitting && !result ? (
        <LoadingState message="Evaluating mandis, forecasts, spoilage, and weather risk..." />
      ) : result ? (
        <div className="space-y-5">
          {/* Primary Verdict Card */}
          <Card
            className={`p-6 border-2 ${
              result.verdict === "HOLD"
                ? "border-[#E7A83E] bg-amber-50/30 dark:bg-amber-950/20"
                : "border-[#238653] bg-[#E8F3EA]/40 dark:bg-emerald-950/20"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold tracking-wide ${
                    result.verdict === "HOLD"
                      ? "bg-[#E7A83E] text-[#1D2B24]"
                      : "bg-[#174D35] text-white"
                  }`}
                >
                  {result.verdict === "HOLD"
                    ? `${t.holdBadge} ${result.hold_days} ${t.daysLabel}`
                    : t.sellNowBadge}
                </span>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    confidenceColor[result.confidence] || confidenceColor.Low
                  }`}
                >
                  {t.confidenceLabel}: {result.confidence}
                </span>
                {result.best_mandi?.weather_risk && result.best_mandi.weather_risk !== "Unavailable" && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-sky-50 text-sky-800">
                    <CloudRain className="w-3.5 h-3.5" /> {t.weatherRisk}: {result.best_mandi.weather_risk}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 uppercase">
                  {result.verification_status || "verified"} • {result.data_category || "demo"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Freshness: {result.data_freshness} ({formatDate(result.latest_price_date)})
                </span>
              </div>
            </div>

            <h3 className="text-2xl sm:text-3xl font-extrabold text-[#174D35] dark:text-emerald-200 mt-4">
              {lang === "ta" && result.verdict_label_ta ? result.verdict_label_ta : result.verdict_label}
            </h3>

            {result.warning && (
              <div className="mt-3 p-3 rounded-xl bg-amber-100/80 text-amber-950 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{result.warning}</span>
              </div>
            )}

            <div className="mt-5 grid sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-emerald-900/10">
                <span className="text-xs text-slate-500 dark:text-slate-400 block">Estimated Total Net Return</span>
                <span className="text-2xl font-extrabold text-[#174D35] dark:text-emerald-300">
                  {formatINR(result.expected_net_return)}
                </span>
                <span className="text-xs text-slate-500 block mt-0.5">{formatINR(result.net_per_quintal)}/qtl</span>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-emerald-900/10">
                <span className="text-xs text-slate-500 dark:text-slate-400 block">{t.upliftLabel}</span>
                <span
                  className={`text-2xl font-extrabold ${
                    result.uplift_vs_sell_now > 0 ? "text-[#238653]" : "text-slate-700 dark:text-slate-200"
                  }`}
                >
                  {result.uplift_vs_sell_now >= 0 ? "+" : ""}
                  {formatINR(result.uplift_vs_sell_now)}
                </span>
                <span className="text-xs text-slate-500 block mt-0.5">
                  Sell today best: {formatINR(result.best_sell_now_net)}
                </span>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-emerald-900/10">
                <span className="text-xs text-slate-500 dark:text-slate-400 block">Recommended Mandi</span>
                <span className="text-base font-bold text-[#1D2B24] dark:text-white block mt-0.5">
                  {result.best_mandi?.name}
                </span>
                <span className="text-xs text-slate-500 block mt-0.5">
                  {result.best_mandi?.district} • ~{result.best_mandi?.distance_km} km straight-line
                </span>
              </div>
            </div>

            {/* Expandable Why? section */}
            <div className="mt-5 border-t border-emerald-900/10 pt-4">
              <button
                type="button"
                onClick={() => setWhyOpen(!whyOpen)}
                className="min-h-[44px] w-full flex items-center justify-between text-left text-sm font-bold text-[#174D35] dark:text-emerald-300"
              >
                <span className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" /> {t.whyExpand}
                </span>
                {whyOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {whyOpen && (
                <ul className="mt-2 space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 list-disc pl-5">
                  {(lang === "ta" && result.reasons_ta?.length ? result.reasons_ta : result.reasons || []).map(
                    (reason, idx) => (
                      <li key={idx}>{reason}</li>
                    )
                  )}
                </ul>
              )}
            </div>

            <p className="mt-4 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0" /> {t.estimateNotice} Source: {result.source}
            </p>
          </Card>

          {/* Timeline Chart */}
          {timelineData.length > 0 && (
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-[#174D35] dark:text-emerald-300">
                    Estimated Net Return by Hold Horizon ({quantity} Quintals)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Includes forecast modal price minus transport, storage, spoilage, and weather risk penalties.
                  </p>
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timelineData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(val) => [formatINR(val), "Est. Net Return"]} />
                    <Bar dataKey="estimated_net_return" radius={[8, 8, 0, 0]}>
                      {timelineData.map((entry) => (
                        <Cell
                          key={entry.day}
                          fill={entry.day === result.hold_days ? "#174D35" : "#238653"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}
        </div>
      ) : null}
    </div>
  );
}
