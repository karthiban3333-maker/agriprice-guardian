import React, { useEffect, useState } from "react";
import { Users, Sprout, MapPin, IndianRupee, CheckCircle2, Clock, BellRing, Upload } from "lucide-react";
import api from "../../services/api";
import { formatDate, getErrorMessage } from "../../utils/format";
import { Card, StatCard, LoadingState, ErrorState } from "../../components/UI";

export default function AdminOverviewPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStats = async () => {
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
    loadStats();
  }, []);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadStats} />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#1D2B24]">Administrator Overview</h2>
        <p className="text-xs text-slate-600 mt-0.5">Live platform metrics from the AgriPrice Guardian database.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Farmers" value={stats.total_farmers} icon={Users} accent="green" />
        <StatCard title="Total Crops" value={stats.total_crops} icon={Sprout} accent="forest" />
        <StatCard title="Total Mandis" value={stats.total_mandis} icon={MapPin} accent="amber" />
        <StatCard title="Total Price Records" value={stats.total_price_records} icon={IndianRupee} accent="green" />
        <StatCard title="Verified Price Records" value={stats.verified_price_records} icon={CheckCircle2} accent="green" />
        <StatCard title="Pending Verification" value={stats.pending_verification} icon={Clock} accent="red" />
        <StatCard title="Active Alerts" value={stats.active_alerts} subtitle={`${stats.total_notifications} notifications sent`} icon={BellRing} accent="amber" />
        <StatCard title="Recent Imports" value={stats.recent_imports.length} icon={Upload} accent="forest" />
      </div>

      <Card className="p-5">
        <h3 className="text-sm font-bold text-[#174D35] mb-3">Recent Data Import History</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F8F5] text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2.5">File / Source</th>
                <th className="px-3 py-2.5">Total Rows</th>
                <th className="px-3 py-2.5">Imported</th>
                <th className="px-3 py-2.5">Rejected</th>
                <th className="px-3 py-2.5">Duplicates</th>
                <th className="px-3 py-2.5">Pending Verify</th>
                <th className="px-3 py-2.5">Imported At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.recent_imports.map((imp) => (
                <tr key={imp.id}>
                  <td className="px-3 py-2.5">
                    <p className="font-semibold text-[#1D2B24]">{imp.file_name}</p>
                    <p className="text-[11px] text-slate-500">{imp.source}</p>
                  </td>
                  <td className="px-3 py-2.5">{imp.total_rows}</td>
                  <td className="px-3 py-2.5 font-semibold text-[#238653]">{imp.records_imported}</td>
                  <td className="px-3 py-2.5 text-red-600">{imp.records_rejected}</td>
                  <td className="px-3 py-2.5 text-amber-700">{imp.duplicate_records}</td>
                  <td className="px-3 py-2.5">{imp.verification_required}</td>
                  <td className="px-3 py-2.5 text-slate-500">{formatDate(imp.imported_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
