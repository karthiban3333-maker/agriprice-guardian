import React, { useEffect, useState } from "react";
import { Sprout, Trash2, Plus } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useOffline } from "../../context/OfflineContext";
import { usePreferences } from "../../context/PreferencesContext";
import { getErrorMessage } from "../../utils/format";
import { localizeCropName } from "../../utils/i18n";
import { cropEmoji } from "../../utils/farmerHelpers";
import { Card, LoadingState, ErrorState, EmptyState } from "../../components/UI";
import SaveAccountModal from "../../components/SaveAccountModal";
import FarmerSubpageHeader from "../../components/FarmerSubpageHeader";
import GuestSignInPrompt from "../../components/GuestSignInPrompt";

export default function MyCropsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { isOnline } = useOffline();
  const { language, t } = usePreferences();

  const [allCrops, setAllCrops] = useState([]);
  const [myCrops, setMyCrops] = useState([]);
  const [cropId, setCropId] = useState("");
  const [qtyKg, setQtyKg] = useState(500);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showSaveModal, setShowSaveModal] = useState(false);

  const loadData = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [cRes, myRes] = await Promise.all([api.get("/api/crops"), api.get("/api/farmer/crops")]);
      setAllCrops(cRes.data || []);
      setMyCrops(myRes.data || []);
      if (cRes.data?.length > 0 && !cropId) setCropId(cRes.data[0].id);
    } catch (err) {
      setError(getErrorMessage(err, language));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (user?.is_guest) {
      setShowSaveModal(true);
      return;
    }
    try {
      await api.post("/api/farmer/crops", {
        crop_id: cropId,
        expected_quantity: Math.max(0.5, Number(qtyKg) / 100),
      });
      showToast(t("save"));
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err, language), "error");
    }
  };

  const handleRemove = async (id) => {
    try {
      await api.delete(`/api/farmer/crops/${id}`);
      showToast(t("deleteBtn"));
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err, language), "error");
    }
  };

  if (!user) {
    return (
      <div className="space-y-5">
        <FarmerSubpageHeader title={t("myCrops")} subtitle={t("myCropsSub")} />
        <GuestSignInPrompt />
      </div>
    );
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <SaveAccountModal
        open={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        onSaved={() => loadData()}
      />
      <FarmerSubpageHeader title={t("myCrops")} subtitle={t("myCropsSub")} />

      <Card className="p-5">
        <form onSubmit={handleAdd} className="grid sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {t("chooseCropLabel")}
            </label>
            <select
              value={cropId}
              onChange={(e) => setCropId(e.target.value)}
              className="w-full min-h-[48px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm bg-white dark:bg-slate-800"
            >
              {allCrops.map((c) => (
                <option key={c.id} value={c.id}>
                  {localizeCropName(c, language)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {t("quantityKgLabel")}
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQtyKg((q) => Math.max(50, Number(q) - 50))}
                className="min-w-[44px] min-h-[48px] rounded-xl bg-slate-100 dark:bg-slate-800 font-extrabold text-sm"
              >
                -50
              </button>
              <span className="flex-1 text-center font-extrabold text-base">
                {qtyKg} {t("kgUnit")}
              </span>
              <button
                type="button"
                onClick={() => setQtyKg((q) => Number(q) + 50)}
                className="min-w-[44px] min-h-[48px] rounded-xl bg-[#E8F3EA] text-[#174D35] font-extrabold text-sm"
              >
                +50
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={!isOnline}
            className="min-h-[48px] py-2.5 px-4 rounded-xl bg-[#238653] text-white text-sm font-extrabold hover:bg-[#174D35] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" /> {t("addCrop")}
          </button>
        </form>
      </Card>

      {myCrops.length === 0 ? (
        <EmptyState title={t("myCrops")} description={t("myCropsSub")} />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {myCrops.map((fc) => (
            <Card key={fc.id} className="p-5 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="text-3xl leading-none" aria-hidden="true">
                  {cropEmoji(fc.crop?.name)}
                </span>
                <div>
                  <h3 className="font-extrabold text-base text-[#1D2B24] dark:text-white">
                    {localizeCropName(fc.crop, language)}
                  </h3>
                  <p className="text-sm font-semibold text-[#174D35] dark:text-emerald-300 mt-1">
                    {Math.round(Number(fc.expected_quantity || 0) * 100)} {t("kgUnit")}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(fc.id)}
                className="min-w-[44px] min-h-[44px] rounded-xl text-red-600 hover:bg-red-50 flex items-center justify-center"
                aria-label={t("deleteBtn")}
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
