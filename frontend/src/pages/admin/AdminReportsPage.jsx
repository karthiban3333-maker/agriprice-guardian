import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import api from "../../services/api";
import { getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState } from "../../components/UI";

export default function AdminReportsPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReports = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/admin/dashboard");
      setStats(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const exportVerifiedPricesCSV = async () => {
    const res = await api.get("/api/prices/latest", { params: { limit: 500 } });
    const rows = res.data;
    const headers = ["crop_name", "variety", "mandi_name", "district", "min_price", "max_price", "modal_price", "arrival_quantity", "price_date", "source"];
    const csvLines = [
      headers.join(","),
      ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? "")).join(",")),
    ];
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agriprice_verified_prices_report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={loadReports} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#1D2B24]">System Reports</h2>
          <p className="text-xs text-slate-600 mt-0.5">Export verified market price records and review platform coverage.</p>
        </div>
        <button
          onClick={exportVerifiedPricesCSV}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#238653] text-white text-xs font-semibold hover:bg-[#174D35]"
        >
          <Download className="w-4 h-4" /> Download Verified Prices CSV
        </button>
      </div>

      <Card className="p-6 space-y-3 text-sm">
        <p><strong>Verified Price Coverage:</strong> {stats.verified_price_records} / {stats.total_price_records} records</p>
        <p><strong>Pending Verification Queue:</strong> {stats.pending_verification} records</p>
        <p><strong>Registered Farmers:</strong> {stats.total_farmers}</p>
        <p><strong>Active Mandis Covered:</strong> {stats.total_mandis}</p>
        <p><strong>Active Farmer Price Alerts:</strong> {stats.active_alerts}</p>
      </Card>
    </div>
  );
}
