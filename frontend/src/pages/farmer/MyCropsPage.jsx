import React, { useEffect, useState } from "react";
import { Sprout, Trash2, Plus } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useOffline } from "../../context/OfflineContext";
import { getT } from "../../utils/i18n";
import { getErrorMessage } from "../../utils/format";
import { Card, LoadingState, ErrorState, EmptyState } from "../../components/UI";
import SaveAccountModal from "../../components/SaveAccountModal";

export default function MyCropsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { isOnline } = useOffline();
  const t = getT(user?.preferred_language);

  const [allCrops, setAllCrops] = useState([]);
  const [myCrops, setMyCrops] = useState([]);
  const [cropId, setCropId] = useState("");
  const [qty, setQty] = useState(15);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showSaveModal, setShowSaveModal] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [cRes, myRes] = await Promise.all([api.get("/api/crops"), api.get("/api/farmer/crops")]);
      setAllCrops(cRes.data);
      setMyCrops(myRes.data);
      if (cRes.data.length > 0 && !cropId) setCropId(cRes.data[0].id);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (user?.is_guest) {
      setShowSaveModal(true);
      return;
    }
    try {
      await api.post("/api/farmer/crops", {
        crop_id: cropId,
        expected_quantity: Number(qty),
      });
      showToast("Crop selection saved.");
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const handleRemove = async (id) => {
    try {
      await api.delete(`/api/farmer/crops/${id}`);
      showToast("Crop removed from your list.");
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
        <h2 className="text-xl font-bold text-[#174D35]">{t.myCrops}</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Select the crops and expected harvest quantity (quintals) to personalize dashboard recommendations.
        </p>
      </div>

      <Card className="p-5">
        <form onSubmit={handleAdd} className="grid sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Crop &amp; Variety</label>
            <select
              value={cropId}
              onChange={(e) => setCropId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {allCrops.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.name_ta ? `(${c.name_ta})` : ""} — {c.variety}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Expected Harvest (Quintals)</label>
            <input
              type="number"
              min={1}
              step="0.5"
              required
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={!isOnline}
            title={!isOnline ? "Adding crops is disabled while offline" : t.addCrop}
            className="py-2.5 px-4 rounded-xl bg-[#238653] text-white text-sm font-semibold hover:bg-[#174D35] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" /> {isOnline ? t.addCrop : "Offline (Read-Only)"}
          </button>
        </form>
      </Card>

      {myCrops.length === 0 ? (
        <EmptyState title="No crops selected" description="Add your first crop above to track nearby mandi net returns." />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {myCrops.map((fc) => (
            <Card key={fc.id} className="p-5 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-[#E8F3EA] text-[#238653]">
                  <Sprout className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-[#1D2B24]">
                    {fc.crop.name} {fc.crop.name_ta ? `(${fc.crop.name_ta})` : ""}
                  </h3>
                  <p className="text-xs text-slate-500">Variety: {fc.crop.variety}</p>
                  <p className="text-sm font-semibold text-[#174D35] mt-2">
                    Expected: {fc.expected_quantity} {fc.crop.unit}s
                  </p>
                </div>
              </div>
              <button
                onClick={() => handleRemove(fc.id)}
                className="p-2 rounded-xl text-red-600 hover:bg-red-50"
                title="Remove crop"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
