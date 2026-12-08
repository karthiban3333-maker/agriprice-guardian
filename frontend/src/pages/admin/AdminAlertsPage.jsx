import React, { useEffect, useState } from "react";
import api from "../../services/api";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState } from "../../components/UI";

export default function AdminAlertsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAlerts = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/admin/alerts");
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, []);

  if (loading) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={loadAlerts} />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#1D2B24]">Alert &amp; Notification Monitoring</h2>
        <p className="text-xs text-slate-600 mt-0.5">System-wide active farmer alerts and delivered notifications.</p>
      </div>

      <Card className="p-5">
        <h3 className="text-sm font-bold text-[#174D35] mb-3">Active &amp; Configured Alerts ({data.alerts.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F8F5] text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2">Farmer</th>
                <th className="px-3 py-2">Crop / Mandi</th>
                <th className="px-3 py-2">Condition</th>
                <th className="px-3 py-2">Target</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.alerts.map((a) => (
                <tr key={a.id}>
                  <td className="px-3 py-2 font-medium">{a.farmer_name}</td>
                  <td className="px-3 py-2">{a.crop_name} • {a.mandi_name}</td>
                  <td className="px-3 py-2">{a.condition.replaceAll("_", " ")}</td>
                  <td className="px-3 py-2 font-semibold">{formatINR(a.target_price)}</td>
                  <td className="px-3 py-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${a.is_active ? "bg-[#E8F3EA] text-[#174D35]" : "bg-slate-100"}`}>
                      {a.is_active ? "Active" : "Paused"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="text-sm font-bold text-[#174D35] mb-3">Delivered Notifications ({data.recent_notifications.length})</h3>
        <div className="divide-y divide-slate-100 text-xs">
          {data.recent_notifications.map((n) => (
            <div key={n.id} className="py-2.5 flex items-center justify-between gap-4">
              <div>
                <p className="font-bold text-[#1D2B24]">{n.title}</p>
                <p className="text-slate-600">{n.message}</p>
              </div>
              <div className="text-right shrink-0">
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-semibold uppercase">{n.status}</span>
                <p className="text-[10px] text-slate-400 mt-1">{formatDate(n.sent_at)}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
