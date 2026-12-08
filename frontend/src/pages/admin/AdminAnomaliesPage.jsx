import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import api from "../../services/api";
import { formatINR, getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState } from "../../components/UI";

export default function AdminAnomaliesPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnomalies = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/admin/anomalies");
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnomalies();
  }, []);

  if (loading) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={loadAnomalies} />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#1D2B24]">Anomaly Monitoring</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Z-score oversight across all regulated mandis ({data.oversupply_warnings_count} active oversupply warnings
          {data.flagged_bids_count ? `, ${data.flagged_bids_count} flagged dealer bids` : ""}).
        </p>
      </div>

      {data.flagged_bids?.length > 0 && (
        <Card className="p-5 border-red-200 bg-red-50/30 space-y-3">
          <h3 className="text-sm font-bold text-red-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> Flagged Dealer Buy Bids ({data.flagged_bids.length})
          </h3>
          <div className="divide-y divide-red-100 text-xs">
            {data.flagged_bids.map((fb) => (
              <div key={fb.bid_id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong>{fb.business_name}</strong> ({fb.mandi_name}) — {fb.crop_name} @ {formatINR(fb.price_per_quintal)}/qtl
                </div>
                <span className="text-red-700 font-semibold">{fb.flag_reason}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F8F5] text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Crop / Mandi</th>
                <th className="px-4 py-3">Arrivals (Latest / Avg)</th>
                <th className="px-4 py-3">Price (Latest / Avg)</th>
                <th className="px-4 py-3">Z-Scores</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.anomalies.map((a, i) => (
                <tr key={i} className={a.is_oversupply_warning ? "bg-red-50/40" : ""}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#1D2B24]">{a.crop_name}</p>
                    <p className="text-slate-500">{a.mandi_name}</p>
                  </td>
                  <td className="px-4 py-3">{a.latest_arrivals ?? "—"} / {a.hist_avg_arrivals ?? "—"} qtl</td>
                  <td className="px-4 py-3">{formatINR(a.latest_price)} / {formatINR(a.hist_avg_price)}</td>
                  <td className="px-4 py-3 font-mono">
                    Arr: {a.arrival_z_score ?? "—"} <br /> Price: {a.price_z_score ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        a.is_oversupply_warning ? "bg-red-100 text-red-800" : "bg-[#E8F3EA] text-[#174D35]"
                      }`}
                    >
                      {a.is_oversupply_warning ? <AlertTriangle className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                      {a.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600 max-w-xs">{a.explanation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
