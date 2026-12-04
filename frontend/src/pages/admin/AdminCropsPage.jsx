import React, { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import api from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../utils/format";
import { Card, LoadingState, ErrorState } from "../../components/UI";

export default function AdminCropsPage() {
  const { showToast } = useToast();
  const [crops, setCrops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", name_ta: "", variety: "Local", unit: "Quintal" });
  const [editingSL, setEditingSL] = useState(null);
  const [slForm, setSlForm] = useState({ shelf_life_days: 5, spoilage_rate_per_day: 0.02, notes: "" });

  const loadCrops = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/crops", { params: { include_inactive: true } });
      setCrops(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCrops();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await api.post("/api/admin/crops", { ...form, is_active: true });
      showToast("Crop added to master catalog.");
      setForm({ name: "", name_ta: "", variety: "Local", unit: "Quintal" });
      loadCrops();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const toggleActive = async (crop) => {
    try {
      await api.patch(`/api/admin/crops/${crop.id}`, { is_active: !crop.is_active });
      showToast(`Crop ${!crop.is_active ? "activated" : "deactivated"}.`);
      loadCrops();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const openShelfLifeModal = (crop) => {
    setEditingSL(crop);
    setSlForm({
      shelf_life_days: crop.shelf_life?.shelf_life_days ?? 5,
      spoilage_rate_per_day: crop.shelf_life?.spoilage_rate_per_day ?? 0.02,
      notes: crop.shelf_life?.notes ?? "Assumption – editable by admin",
    });
  };

  const saveShelfLife = async (e) => {
    e.preventDefault();
    if (!editingSL) return;
    try {
      await api.put(`/api/admin/crops/${editingSL.id}/shelf-life`, {
        shelf_life_days: Number(slForm.shelf_life_days),
        spoilage_rate_per_day: Number(slForm.spoilage_rate_per_day),
        notes: slForm.notes,
      });
      showToast(`Updated shelf-life assumptions for ${editingSL.name}.`);
      setEditingSL(null);
      loadCrops();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadCrops} />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#1D2B24]">Crop Management</h2>
        <p className="text-xs text-slate-600 mt-0.5">Manage supported crops, Tamil labels, varieties, and active status.</p>
      </div>

      <Card className="p-5">
        <form onSubmit={handleAdd} className="grid sm:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Crop Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Turmeric"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Tamil Name</label>
            <input
              type="text"
              value={form.name_ta}
              onChange={(e) => setForm({ ...form, name_ta: e.target.value })}
              placeholder="மஞ்சள்"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Variety</label>
            <input
              type="text"
              required
              value={form.variety}
              onChange={(e) => setForm({ ...form, variety: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Unit</label>
            <input
              type="text"
              required
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <button
            type="submit"
            className="py-2.5 px-4 rounded-xl bg-[#238653] text-white text-sm font-semibold hover:bg-[#174D35] flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Crop
          </button>
        </form>
      </Card>

      <Card className="overflow-hidden">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-[#F6F8F5] text-slate-600 text-xs uppercase">
            <tr>
              <th className="px-4 py-3">Crop Name</th>
              <th className="px-4 py-3">Tamil Label</th>
              <th className="px-4 py-3">Variety</th>
              <th className="px-4 py-3">Unit</th>
              <th className="px-4 py-3">Shelf Life (Assumption)</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {crops.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-bold text-[#1D2B24]">{c.name}</td>
                <td className="px-4 py-3 text-slate-600">{c.name_ta || "—"}</td>
                <td className="px-4 py-3">{c.variety}</td>
                <td className="px-4 py-3">{c.unit}</td>
                <td className="px-4 py-3 text-xs">
                  {c.shelf_life ? (
                    <div>
                      <span className="font-semibold text-[#174D35]">
                        {c.shelf_life.shelf_life_days}d • {(c.shelf_life.spoilage_rate_per_day * 100).toFixed(1)}%/day
                      </span>
                      <p className="text-[10px] text-slate-400 truncate max-w-[180px]">{c.shelf_life.notes}</p>
                    </div>
                  ) : (
                    <span className="text-slate-400">Default</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      c.is_active ? "bg-[#E8F3EA] text-[#174D35]" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {c.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="px-4 py-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => openShelfLifeModal(c)}
                    className="px-3 py-1.5 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-semibold hover:bg-[#d8ecdc]"
                  >
                    Edit Shelf Life
                  </button>
                  <button
                    onClick={() => toggleActive(c)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                  >
                    {c.is_active ? "Deactivate" : "Activate"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {editingSL && (
        <div className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={saveShelfLife} className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-[#174D35]">
              Edit Shelf Life &amp; Spoilage — {editingSL.name}
            </h3>
            <p className="text-xs text-amber-800 bg-amber-50 p-2.5 rounded-xl">
              Values are advisory assumptions editable by admin (not scientific guarantees).
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Shelf Life (Days, 1-30)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  required
                  value={slForm.shelf_life_days}
                  onChange={(e) => setSlForm({ ...slForm, shelf_life_days: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Spoilage Rate / Day (0-0.5)</label>
                <input
                  type="number"
                  min={0}
                  max={0.5}
                  step="0.001"
                  required
                  value={slForm.spoilage_rate_per_day}
                  onChange={(e) => setSlForm({ ...slForm, spoilage_rate_per_day: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Admin Assumption Notes</label>
              <input
                type="text"
                value={slForm.notes}
                onChange={(e) => setSlForm({ ...slForm, notes: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingSL(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#238653] text-white text-xs font-semibold">
                Save Assumption
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
