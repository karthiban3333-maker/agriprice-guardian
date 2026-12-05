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
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState } from "../../components/UI";

export default function PricePredictionPage() {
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#174D35]">AI Price Prediction</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Time-series RandomForestRegressor with strictly past lag features &amp; Moving Average fallback.
          </p>
        </div>
        <button
          onClick={() => loadPrediction(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#238653] text-white text-xs font-semibold hover:bg-[#174D35]"
        >
          <Sparkles className="w-4 h-4" /> Train &amp; Save Forecast
        </button>
      </div>

      <Card className="p-4 grid sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Selected Crop</label>
          <select
            value={cropId}
            onChange={(e) => setCropId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            {crops.map((c) => (
              <option key={c.id} value={c.id}>{c.name} ({c.variety})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Selected Mandi</label>
          <select
            value={mandiId}
            onChange={(e) => setMandiId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            {mandis.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Forecast Horizon</label>
          <div className="grid grid-cols-2 gap-2">
            {[3, 7].map((d) => (
              <button
                key={d}
                onClick={() => setHorizon(d)}
                className={`py-2 rounded-xl text-sm font-semibold border ${
                  horizon === d
                    ? "bg-[#174D35] text-white border-[#174D35]"
                    : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {d}-Day Forecast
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
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4">
              <span className="text-xs text-slate-500">Latest Verified Price</span>
              <p className="text-xl font-bold text-[#1D2B24] mt-1">{formatINR(prediction.latest_actual_price)}/qtl</p>
              <span className="text-[11px] text-slate-400">{formatDate(prediction.latest_actual_date)}</span>
            </Card>
            <Card className="p-4 bg-[#E8F3EA]/60">
              <span className="text-xs text-[#174D35] font-semibold">Day +{horizon} Predicted Price</span>
              <p className="text-xl font-bold text-[#174D35] mt-1">
                {formatINR(prediction.forecasts[prediction.forecasts.length - 1]?.predicted_price)}/qtl
              </p>
              <span className="text-[11px] text-[#238653]">
                Trend: {prediction.trend} ({prediction.expected_change_percent >= 0 ? "+" : ""}
                {prediction.expected_change_percent}%)
              </span>
            </Card>
            <Card className="p-4">
              <span className="text-xs text-slate-500">Model &amp; Validation MAE</span>
              <p className="text-sm font-bold text-[#1D2B24] mt-1">{prediction.model_name}</p>
              <span className="text-xs text-slate-600">Holdout MAE: ±{formatINR(prediction.mae_score)}/qtl</span>
            </Card>
            <Card className="p-4">
              <span className="text-xs text-slate-500">Training Observations</span>
              <p className="text-xl font-bold text-[#1D2B24] mt-1">{prediction.observations}</p>
              <span className="text-[11px] text-slate-400">Updated {formatDate(prediction.last_model_update)}</span>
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
                    <td className="px-4 py-3 font-medium">{formatDate(f.target_date)}</td>
                    <td className="px-4 py-3 font-bold text-[#174D35]">{formatINR(f.predicted_price)}/qtl</td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatINR(f.lower_price)} – {formatINR(f.upper_price)}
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
