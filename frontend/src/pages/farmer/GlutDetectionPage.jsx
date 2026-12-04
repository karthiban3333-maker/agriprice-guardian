import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import api from "../../services/api";
import { formatINR, getErrorMessage } from "../../utils/format";
import { Card, LoadingState, ErrorState } from "../../components/UI";

export default function GlutDetectionPage() {
  const [crops, setCrops] = useState([]);
  const [cropId, setCropId] = useState("");
  const [warningsOnly, setWarningsOnly] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/api/crops").then((res) => setCrops(res.data));
  }, []);

  const fetchAnomalies = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/anomalies", {
        params: {
          crop_id: cropId || undefined,
          warnings_only: warningsOnly,
        },
      });
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnomalies();
  }, [cropId, warningsOnly]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#174D35]">Market Glut &amp; Oversupply Detection</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Z-score anomaly analysis comparing recent arrival surges and simultaneous price declines against historical baselines.
          </p>
        </div>
        <button
          onClick={fetchAnomalies}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-semibold hover:bg-[#d8ecdc]"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Re-Analyze Markets
        </button>
      </div>

      <Card className="p-4 flex flex-wrap items-center gap-4">
        <select
          value={cropId}
          onChange={(e) => setCropId(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="">All Crops</option>
          {crops.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={warningsOnly}
            onChange={(e) => setWarningsOnly(e.target.checked)}
            className="rounded text-[#238653]"
          />
          Show Potential Market Oversupply Warnings Only
        </label>

        {data && (
          <span className="ml-auto text-xs font-semibold px-3 py-1 rounded-full bg-amber-50 text-amber-900">
            {data.oversupply_warnings_count} Oversupply Warnings across {data.total_analyzed} Market-Crop Pairs
          </span>
        )}
      </Card>

      {loading ? (
        <LoadingState message="Analyzing arrival & price Z-scores..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchAnomalies} />
      ) : (
        <div className="space-y-4">
          {data?.anomalies.map((item, idx) => (
            <Card
              key={idx}
              className={`p-5 ${
                item.is_oversupply_warning ? "border-red-300 bg-red-50/30" : ""
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase text-[#238653]">{item.crop_name}</span>
                  <h3 className="text-base font-bold text-[#1D2B24]">{item.mandi_name} ({item.district})</h3>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                    item.is_oversupply_warning
                      ? "bg-red-100 text-red-800"
                      : item.status === "Normal"
                      ? "bg-[#E8F3EA] text-[#174D35]"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {item.is_oversupply_warning ? (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  {item.status}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white border border-slate-100">
                  <span className="text-slate-500 block">Hist. Avg Arrivals</span>
                  <span className="font-bold text-sm">{item.hist_avg_arrivals ?? "—"} qtl</span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-100">
                  <span className="text-slate-500 block">Latest Arrivals</span>
                  <span className="font-bold text-sm">
                    {item.latest_arrivals ?? "—"} qtl
                    {item.arrival_z_score !== null && ` (Z=${item.arrival_z_score})`}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-100">
                  <span className="text-slate-500 block">Hist. Avg Price</span>
                  <span className="font-bold text-sm">{formatINR(item.hist_avg_price)}/qtl</span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-100">
                  <span className="text-slate-500 block">Latest Modal Price</span>
                  <span className="font-bold text-sm">
                    {formatINR(item.latest_price)}/qtl
                    {item.price_z_score !== null && ` (Z=${item.price_z_score})`}
                  </span>
                </div>
              </div>

              <p className="mt-3 text-xs text-slate-700 leading-relaxed bg-white/80 p-3 rounded-xl border border-slate-100">
                <strong>Analysis Reason:</strong> {item.explanation}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
