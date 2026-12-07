import React, { useEffect, useState } from "react";
import { TrendingUp, Sparkles, AlertCircle } from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import api from "../../services/api";
import { usePreferences } from "../../context/PreferencesContext";
import { formatDate, getErrorMessage } from "../../utils/format";
import { formatPerKg, localizeCropName, localizeMandiName } from "../../utils/i18n";
import { Card, SkeletonDashboard, ErrorState } from "../../components/UI";
import FarmerSubpageHeader from "../../components/FarmerSubpageHeader";

export default function PricePredictionPage() {
  const { language, t } = usePreferences();
  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [cropId, setCropId] = useState("");
  const [mandiId, setMandiId] = useState("");
  const [horizon, setHorizon] = useState(3);
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.get("/api/crops"), api.get("/api/mandis")])
      .then(([cRes, mRes]) => {
        setCrops(cRes.data);
        setMandis(mRes.data);
        if (cRes.data.length > 0) setCropId(cRes.data[0].id);
        else setLoading(false);
        if (mRes.data.length > 0) setMandiId(mRes.data[0].id);
        else setLoading(false);
      })
      .catch((err) => {
        setError(getErrorMessage(err));
        setLoading(false);
      });
  }, []);

  const loadPrediction = async (persist = false) => {
    if (!cropId || !mandiId) return;
    setLoading(true);
    setError("");
    try {
      const res = persist
        ? await api.post("/api/predictions/generate", {
          crop_id: cropId,
          mandi_id: mandiId,
          horizon_days: horizon,
        })
        : await api.get("/api/predictions", {
          params: { crop_id: cropId, mandi_id: mandiId, horizon_days: horizon },
        });
      setPrediction(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (cropId && mandiId) loadPrediction(false);
  }, [cropId, mandiId, horizon]);

  const chartData = [];
  if (prediction) {
    (prediction.history || []).forEach((h) => {
      chartData.push({
        date: h.price_date,
        actual: h.modal_price,
      });
    });
    (prediction.forecasts || []).forEach((f) => {
      chartData.push({
        date: f.target_date,
        predicted: f.predicted_price,
        range: [f.lower_price, f.upper_price],
      });
    });
  }

  return (
    <div className="space-y-6">
      <FarmerSubpageHeader
        title={t("pricePrediction")}
        subtitle={t("predictionSub")}
        rightSlot={
          <button
            type="button"
            onClick={() => loadPrediction(true)}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-[#238653] text-white text-xs font-extrabold hover:bg-[#174D35]"
          >
            <Sparkles className="w-4 h-4" />
            <span className="hidden sm:inline">{t("reAnalyzeBtn")}</span>
          </button>
        }
      />

      <Card className="p-4 grid sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">{t("chooseCropLabel")}</label>
          <select
            value={cropId}
            onChange={(e) => setCropId(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm bg-white dark:bg-slate-800"
          >
            {crops.map((c) => (
              <option key={c.id} value={c.id}>{localizeCropName(c, language)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">{t("chooseMandiLabel")}</label>
          <select
            value={mandiId}
            onChange={(e) => setMandiId(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm bg-white dark:bg-slate-800"
          >
            {mandis.map((m) => (
              <option key={m.id} value={m.id}>{localizeMandiName(m.name, language)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">{t("daysLabel")}</label>
          <div className="grid grid-cols-2 gap-2">
            {[3, 7].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setHorizon(d)}
                className={`min-h-[44px] py-2 rounded-xl text-sm font-bold border ${horizon === d
                    ? "bg-[#174D35] text-white border-[#174D35]"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200"
                  }`}
              >
                {d} {language === "ta" ? "நாள்" : "Days"}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {loading ? (
        <SkeletonDashboard />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadPrediction(false)} />
      ) : prediction && !prediction.can_forecast ? (
        <Card className="p-8 text-center border-amber-200 bg-amber-50/40">
          <AlertCircle className="w-9 h-9 text-[#E7A83E] mx-auto mb-3" />
          <h3 className="text-base font-bold text-[#1D2B24]">{prediction.message}</h3>
          <p className="text-xs text-slate-600 mt-1">
            Observations available: {prediction.observations}. At least 10 verified historical price points are required.
          </p>
        </Card>
      ) : prediction ? (
        <>
          <div className="grid sm:grid-cols-2 gap-4">
            <Card className="p-4">
              <span className="text-xs text-slate-500">{t("homeTodayPricesTitle")}</span>
              <p className="text-xl font-extrabold text-[#1D2B24] dark:text-white mt-1">
                {formatPerKg(prediction.latest_actual_price, language)}
              </p>
              <span className="text-[11px] text-slate-400">{formatDate(prediction.latest_actual_date, language)}</span>
            </Card>
            <Card className="p-4 bg-[#E8F3EA]/60">
              <span className="text-xs text-[#174D35] font-semibold">+{horizon} {language === "ta" ? "நாள் கணிப்பு" : "Day Forecast"}</span>
              <p className="text-xl font-extrabold text-[#174D35] mt-1">
                {formatPerKg(prediction.forecasts[prediction.forecasts.length - 1]?.predicted_price, language)}
              </p>
              <span className="text-[11px] text-[#238653]">
                {prediction.expected_change_percent >= 0 ? "+" : ""}{prediction.expected_change_percent}%
              </span>
            </Card>
          </div>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-[#174D35] mb-3 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#238653]" /> Historical Prices &amp; {horizon}-Day AI Forecast Band
            </h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                  <YAxis tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
                  <Tooltip />
                  <Area type="monotone" dataKey="range" name="Estimated Range" fill="#E7A83E" fillOpacity={0.22} stroke="none" />
                  <Line type="monotone" dataKey="actual" name="Historical Modal" stroke="#174D35" strokeWidth={2.5} dot={{ r: 2 }} />
                  <Line type="monotone" dataKey="predicted" name="Predicted Modal" stroke="#E7A83E" strokeWidth={2.5} strokeDasharray="5 5" dot={{ r: 4 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#F6F8F5] text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Forecast Date</th>
                  <th className="px-4 py-3">Predicted Modal Price</th>
                  <th className="px-4 py-3">Validated Price Range (Lower – Upper)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {prediction.forecasts.map((f) => (
                  <tr key={f.target_date}>
                    <td className="px-4 py-3 font-medium">{formatDate(f.target_date, language)}</td>
                    <td className="px-4 py-3 font-bold text-[#174D35]">{formatPerKg(f.predicted_price, language)}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatPerKg(f.lower_price, language)} – {formatPerKg(f.upper_price, language)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      ) : null}
    </div>
  );
}
