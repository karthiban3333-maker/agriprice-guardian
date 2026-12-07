import React, { useEffect, useState } from "react";
import { BellRing, Trash2, Plus } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useOffline } from "../../context/OfflineContext";
import { usePreferences } from "../../context/PreferencesContext";
import { formatDate, getErrorMessage } from "../../utils/format";
import { formatPerKg, localizeCropName, localizeMandiName } from "../../utils/i18n";
import { Card, LoadingState, ErrorState, ConfirmDialog } from "../../components/UI";
import SaveAccountModal from "../../components/SaveAccountModal";
import FarmerSubpageHeader from "../../components/FarmerSubpageHeader";
import GuestSignInPrompt from "../../components/GuestSignInPrompt";

export default function PriceAlertsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { isOnline } = useOffline();
  const { language, t } = usePreferences();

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
    target_price_kg: 30,
    condition: "rises_above",
    percentage_threshold: 5,
  });

  const conditions = [
    { value: "rises_above", label: language === "ta" ? "விலை இலக்குக்கு மேல் உயரும்போது" : "Price rises above target" },
    { value: "target_reached", label: language === "ta" ? "இலக்கு விலையை அடையும்போது" : "Target price reached" },
    { value: "drops_below", label: language === "ta" ? "விலை இலக்குக்கு கீழ் குறையும்போது" : "Price drops below target" },
    { value: "rises_by_percent", label: language === "ta" ? "குறிப்பிட்ட % உயரும்போது" : "Price rises by %" },
  ];

  const loadData = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [aRes, cRes, mRes] = await Promise.all([
        api.get("/api/alerts"),
        api.get("/api/crops"),
        api.get("/api/mandis"),
      ]);
      setAlerts(aRes.data || []);
      setCrops(cRes.data || []);
      setMandis(mRes.data || []);
      if (cRes.data?.length > 0 && !form.crop_id) {
        setForm((f) => ({ ...f, crop_id: cRes.data[0].id }));
      }
    } catch (err) {
      setError(getErrorMessage(err, language));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id]);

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
        target_price: Number(form.target_price_kg) * 100,
        condition: form.condition,
        percentage_threshold: form.condition === "rises_by_percent" ? Number(form.percentage_threshold) : null,
        is_active: true,
      });
      showToast(t("save"));
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err, language), "error");
    }
  };

  const toggleActive = async (alert) => {
    try {
      await api.patch(`/api/alerts/${alert.id}`, { is_active: !alert.is_active });
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err, language), "error");
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/api/alerts/${deleteId}`);
      showToast(t("deleteBtn"));
      setDeleteId(null);
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err, language), "error");
    }
  };

  if (!user) {
    return (
      <div className="space-y-5">
        <FarmerSubpageHeader title={t("priceAlertsTitle")} subtitle={t("priceAlertsSub")} />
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
      <FarmerSubpageHeader title={t("priceAlertsTitle")} subtitle={t("priceAlertsSub")} />

      <Card className="p-5">
        <h3 className="text-sm font-bold text-[#174D35] dark:text-emerald-200 mb-4 flex items-center gap-2">
          <Plus className="w-4 h-4" /> {t("createAlertBtn")}
        </h3>
        <form onSubmit={handleCreate} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {t("chooseCropLabel")}
            </label>
            <select
              value={form.crop_id}
              onChange={(e) => setForm({ ...form, crop_id: e.target.value })}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm bg-white dark:bg-slate-800"
            >
              {crops.map((c) => (
                <option key={c.id} value={c.id}>{localizeCropName(c, language)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {t("chooseMandiLabel")}
            </label>
            <select
              value={form.mandi_id}
              onChange={(e) => setForm({ ...form, mandi_id: e.target.value })}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm bg-white dark:bg-slate-800"
            >
              <option value="">{t("allCropsOption")}</option>
              {mandis.map((m) => (
                <option key={m.id} value={m.id}>{localizeMandiName(m.name, language)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {t("priceAlerts")}
            </label>
            <select
              value={form.condition}
              onChange={(e) => setForm({ ...form, condition: e.target.value })}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm bg-white dark:bg-slate-800"
            >
              {conditions.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {form.condition === "rises_by_percent" ? "%" : t("perKgUnit")}
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setForm((f) =>
                    f.condition === "rises_by_percent"
                      ? { ...f, percentage_threshold: Math.max(1, Number(f.percentage_threshold) - 1) }
                      : { ...f, target_price_kg: Math.max(1, Number(f.target_price_kg) - 2) }
                  )
                }
                className="min-w-[44px] min-h-[48px] rounded-xl bg-slate-100 dark:bg-slate-800 font-extrabold text-sm"
              >
                -
              </button>
              <span className="flex-1 text-center font-extrabold text-sm">
                {form.condition === "rises_by_percent"
                  ? `${form.percentage_threshold}%`
                  : `₹${form.target_price_kg}${t("perKgUnit")}`}
              </span>
              <button
                type="button"
                onClick={() =>
                  setForm((f) =>
                    f.condition === "rises_by_percent"
                      ? { ...f, percentage_threshold: Number(f.percentage_threshold) + 1 }
                      : { ...f, target_price_kg: Number(f.target_price_kg) + 2 }
                  )
                }
                className="min-w-[44px] min-h-[48px] rounded-xl bg-[#E8F3EA] text-[#174D35] font-extrabold text-sm"
              >
                +
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={!isOnline}
            className="min-h-[48px] py-2.5 px-4 rounded-xl bg-[#238653] text-white font-extrabold text-sm hover:bg-[#174D35] disabled:opacity-50"
          >
            {t("save")}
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
                <p className="font-bold text-sm text-[#1D2B24] dark:text-white">
                  {localizeCropName(a.crop_name, language)} • {localizeMandiName(a.mandi_name, language)}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {a.condition === "rises_by_percent"
                    ? `+${a.percentage_threshold}%`
                    : formatPerKg(a.target_price, language)}
                  {" • "}
                  {formatDate(a.created_at, language)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              <button
                type="button"
                onClick={() => toggleActive(a)}
                className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold ${
                  a.is_active ? "bg-[#E8F3EA] text-[#174D35]" : "bg-slate-100 text-slate-600"
                }`}
              >
                {a.is_active ? (language === "ta" ? "செயலில்" : "Active") : (language === "ta" ? "நிறுத்தம்" : "Paused")}
              </button>
              <button
                type="button"
                onClick={() => setDeleteId(a.id)}
                className="min-w-[44px] min-h-[44px] rounded-xl text-red-600 hover:bg-red-50 flex items-center justify-center"
                aria-label={t("deleteBtn")}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title={t("deleteBtn")}
        message={t("priceAlertsSub")}
        confirmLabel={t("deleteBtn")}
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
