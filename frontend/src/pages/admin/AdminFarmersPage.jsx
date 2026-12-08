import React, { useEffect, useState } from "react";
import { Search, UserCheck, UserX } from "lucide-react";
import api from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { formatDate, getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState } from "../../components/UI";

export default function AdminFarmersPage() {
  const { showToast } = useToast();
  const [farmers, setFarmers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadFarmers = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/admin/farmers", { params: { search: search || undefined } });
      setFarmers(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFarmers();
  }, []);

  const toggleStatus = async (farmer) => {
    try {
      await api.patch(`/api/admin/farmers/${farmer.id}/status`, null, {
        params: { is_active: !farmer.is_active },
      });
      showToast(`Farmer account ${!farmer.is_active ? "activated" : "deactivated"}.`);
      loadFarmers();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#1D2B24]">Farmer Management</h2>
          <p className="text-xs text-slate-600 mt-0.5">Search registered farmer profiles and manage account status.</p>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadFarmers()}
              placeholder="Search name, email, district..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            />
          </div>
          <button
            onClick={loadFarmers}
            className="px-4 py-2 rounded-xl bg-[#238653] text-white text-xs font-semibold hover:bg-[#174D35]"
          >
            Search
          </button>
        </div>
      </div>

      {loading ? (
        <SkeletonDashboard />
      ) : error ? (
        <ErrorState message={error} onRetry={loadFarmers} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#F6F8F5] text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Farmer</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Language</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {farmers.map((f) => (
                  <tr key={f.id}>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#1D2B24]">{f.full_name}</p>
                      <p className="text-xs text-slate-500">{f.email}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{f.phone || "—"}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {f.district} {f.village ? `(${f.village})` : ""}
                    </td>
                    <td className="px-4 py-3 uppercase text-xs font-semibold">{f.preferred_language}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(f.created_at)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          f.is_active ? "bg-[#E8F3EA] text-[#174D35]" : "bg-red-50 text-red-700"
                        }`}
                      >
                        {f.is_active ? "Active" : "Deactivated"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => toggleStatus(f)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                          f.is_active
                            ? "bg-red-50 text-red-700 hover:bg-red-100"
                            : "bg-[#E8F3EA] text-[#174D35] hover:bg-[#d8ecdc]"
                        }`}
                      >
                        {f.is_active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                        {f.is_active ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
