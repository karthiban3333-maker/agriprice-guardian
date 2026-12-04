import React, { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import api from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../utils/format";
import { Card, LoadingState, ErrorState } from "../../components/UI";

export default function AdminMandisPage() {
  const { showToast } = useToast();
  const [mandis, setMandis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    district: "Coimbatore",
    state: "Tamil Nadu",
    latitude: "11.0168",
    longitude: "76.9558",
    market_type: "Regulated Mandi",
  });

  const loadMandis = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/mandis", { params: { include_inactive: true } });
      setMandis(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMandis();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await api.post("/api/admin/mandis", {
        ...form,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        is_active: true,
      });
      showToast("Mandi added to directory.");
      setForm({ ...form, name: "" });
      loadMandis();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const toggleActive = async (mandi) => {
    try {
      await api.patch(`/api/admin/mandis/${mandi.id}`, { is_active: !mandi.is_active });
      showToast(`Mandi ${!mandi.is_active ? "activated" : "deactivated"}.`);
      loadMandis();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadMandis} />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#1D2B24]">Mandi Management</h2>
        <p className="text-xs text-slate-600 mt-0.5">Configure regulated markets with verified GPS coordinates.</p>
      </div>

      <Card className="p-5">
        <form onSubmit={handleAdd} className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Mandi Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Sulur Regulated Market"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">District *</label>
            <input
              type="text"
              required
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Latitude *</label>
            <input
              type="number"
              step="0.0001"
              required
              value={form.latitude}
              onChange={(e) => setForm({ ...form, latitude: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Longitude *</label>
            <input
              type="number"
              step="0.0001"
              required
              value={form.longitude}
              onChange={(e) => setForm({ ...form, longitude: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <button
            type="submit"
            className="py-2.5 px-4 rounded-xl bg-[#238653] text-white text-sm font-semibold hover:bg-[#174D35] flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Mandi
          </button>
        </form>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#F6F8F5] text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Mandi</th>
                <th className="px-4 py-3">District / State</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Coordinates</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {mandis.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 font-bold text-[#1D2B24]">{m.name}</td>
                  <td className="px-4 py-3 text-slate-600">{m.district}, {m.state}</td>
                  <td className="px-4 py-3">{m.market_type}</td>
                  <td className="px-4 py-3 font-mono text-xs">{m.latitude.toFixed(4)}, {m.longitude.toFixed(4)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        m.is_active ? "bg-[#E8F3EA] text-[#174D35]" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {m.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleActive(m)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                    >
                      {m.is_active ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
