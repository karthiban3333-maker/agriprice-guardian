import React, { useEffect, useState } from "react";
import { BellRing, Trash2, Plus } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useOffline } from "../../context/OfflineContext";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, LoadingState, ErrorState, ConfirmDialog } from "../../components/UI";
import SaveAccountModal from "../../components/SaveAccountModal";

const CONDITIONS = [
  { value: "target_reached", label: "Target price reached (>= target)" },
  { value: "rises_above", label: "Price rises above target" },
  { value: "drops_below", label: "Price drops below target" },
  { value: "rises_by_percent", label: "Price rises by selected %" },
  { value: "better_net_return", label: "Better estimated net-return opportunity" },
];

export default function PriceAlertsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { isOnline } = useOffline();
  const [alerts, setAlerts] = useState([]);
  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteId, setDeleteId] = useState(null);
  const [showSaveModal, setShowSaveModal] = useState(false);

  const [form, setForm] = useState({
    crop_id: "",
    mandi_id: "",
    target_price: "2500",
    condition: "rises_above",
    percentage_threshold: "5",
  });

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [aRes, cRes, mRes] = await Promise.all([
        api.get("/api/alerts"),
        api.get("/api/crops"),
        api.get("/api/mandis"),
      ]);
      setAlerts(aRes.data);
      setCrops(cRes.data);
      setMandis(mRes.data);
      if (cRes.data.length > 0 && !form.crop_id) {
        setForm((f) => ({ ...f, crop_id: cRes.data[0].id }));
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (user?.is_guest) {
      setShowSaveModal(true);
      return;
    }
    try {
      await api.post("/api/alerts", {
        crop_id: form.crop_id,
        mandi_id: form.mandi_id || null,
        target_price: Number(form.target_price),
        condition: form.condition,
        percentage_threshold: form.condition === "rises_by_percent" ? Number(form.percentage_threshold) : null,
        is_active: true,
      });
      showToast("Price alert created and evaluated against latest verified prices.");
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const toggleActive = async (alert) => {
    try {
      await api.patch(`/api/alerts/${alert.id}`, { is_active: !alert.is_active });
      showToast(`Alert ${!alert.is_active ? "activated" : "paused"}.`);
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/api/alerts/${deleteId}`);
      showToast("Alert deleted.");
      setDeleteId(null);
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <SaveAccountModal
        open={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        onSaved={() => loadData()}
      />
      <div>
        <h2 className="text-xl font-bold text-[#174D35]">My Price Alerts</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Alerts trigger deduplicated in-app notifications automatically when matching prices are imported or verified.
        </p>
      </div>

      <Card className="p-5">
        <h3 className="text-sm font-bold text-[#174D35] mb-4 flex items-center gap-2">
          <Plus className="w-4 h-4" /> Create New Price Alert
        </h3>
        <form onSubmit={handleCreate} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Crop</label>
            <select
              value={form.crop_id}
              onChange={(e) => setForm({ ...form, crop_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {crops.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Mandi (Optional)</label>
            <select
              value={form.mandi_id}
              onChange={(e) => setForm({ ...form, mandi_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="">All Selected Markets</option>
              {mandis.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Condition</label>
            <select
              value={form.condition}
              onChange={(e) => setForm({ ...form, condition: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {CONDITIONS.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {form.condition === "rises_by_percent" ? "Rise Threshold (%)" : "Target Price (₹/qtl)"}
            </label>
            {form.condition === "rises_by_percent" ? (
              <input
                type="number"
                min={1}
                step="0.5"
                value={form.percentage_threshold}
                onChange={(e) => setForm({ ...form, percentage_threshold: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            ) : (
              <input
                type="number"
                min={0}
                required
                value={form.target_price}
                onChange={(e) => setForm({ ...form, target_price: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            )}
          </div>
          <button
            type="submit"
            disabled={!isOnline}
            title={!isOnline ? "Creating alerts is disabled while offline" : "Save Alert"}
            className="py-2.5 px-4 rounded-xl bg-[#238653] text-white font-semibold text-sm hover:bg-[#174D35] disabled:opacity-50"
          >
            {isOnline ? "Save Alert" : "Offline (Read-Only)"}
          </button>
        </form>
      </Card>

      <div className="space-y-3">
        {alerts.map((a) => (
          <Card key={a.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className={`p-2.5 rounded-xl ${a.is_active ? "bg-[#E8F3EA] text-[#238653]" : "bg-slate-100 text-slate-400"}`}>
                <BellRing className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-sm text-[#1D2B24]">
                  {a.crop_name} • {a.mandi_name}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Condition: <strong>{a.condition.replaceAll("_", " ")}</strong> •{" "}
                  {a.condition === "rises_by_percent"
                    ? `${a.percentage_threshold}% rise`
                    : `Target ${formatINR(a.target_price)}/qtl`}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">Created {formatDate(a.created_at)}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              <button
                onClick={() => toggleActive(a)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                  a.is_active ? "bg-[#E8F3EA] text-[#174D35]" : "bg-slate-100 text-slate-600"
                }`}
              >
                {a.is_active ? "Active" : "Paused"}
              </button>
              <button
                onClick={() => setDeleteId(a.id)}
                className="p-2 rounded-xl text-red-600 hover:bg-red-50"
                title="Delete alert"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Price Alert?"
        message="This alert rule will be removed and will no longer evaluate future mandi prices."
        confirmLabel="Delete Alert"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
