import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  Trash2,
  ArrowRight,
  CheckCircle2,
  XCircle,
  PhoneCall,
  MessageCircle,
  Store,
} from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { usePreferences } from "../../context/PreferencesContext";
import { formatDate, getErrorMessage } from "../../utils/format";
import { formatPerKg, localizeCropName, localizeMandiName, localizeStatus } from "../../utils/i18n";
import { cropEmoji } from "../../utils/farmerHelpers";
import { Card, SkeletonDashboard, ErrorState, EmptyState } from "../../components/UI";
import SaveAccountModal from "../../components/SaveAccountModal";
import FarmerSubpageHeader from "../../components/FarmerSubpageHeader";
import GuestSignInPrompt from "../../components/GuestSignInPrompt";

export default function MyStockPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { language, t } = usePreferences();

  const [crops, setCrops] = useState([]);
  const [stocks, setStocks] = useState([]);
  const [interests, setInterests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showSaveModal, setShowSaveModal] = useState(false);

  const [form, setForm] = useState({
    crop_id: "",
    quantity_kg: 500,
    expected_price_per_kg: "",
    ready_date: new Date().toISOString().slice(0, 10),
  });

  const loadData = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [cRes, sRes, iRes] = await Promise.all([
        api.get("/api/crops"),
        api.get("/api/stock"),
        api.get("/api/farmer/interests"),
      ]);
      const cList = cRes.data || [];
      setCrops(cList);
      setStocks(sRes.data || []);
      setInterests(iRes.data || []);
      if (cList.length > 0 && !form.crop_id) {
        setForm((f) => ({ ...f, crop_id: cList[0].id }));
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
      await api.post("/api/stock", {
        crop_id: form.crop_id,
        quantity_kg: Number(form.quantity_kg),
        expected_price_per_quintal: form.expected_price_per_kg
          ? Number(form.expected_price_per_kg) * 100
          : null,
        ready_date: form.ready_date,
      });
      showToast(t("save"));
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err, language), "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/api/stock/${id}`);
      showToast(t("deleteBtn"));
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err, language), "error");
    }
  };

  const respondInterest = async (interestId, status) => {
    if (user?.is_guest) {
      setShowSaveModal(true);
      return;
    }
    try {
      await api.patch(`/api/farmer/interests/${interestId}`, { status });
      showToast(localizeStatus(status, language));
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err, language), "error");
    }
  };

  if (!user) {
    return (
      <div className="space-y-5">
        <FarmerSubpageHeader title={t("myStock")} subtitle={t("myStockSub")} />
        <GuestSignInPrompt />
      </div>
    );
  }

  if (loading) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <SaveAccountModal open={showSaveModal} onClose={() => setShowSaveModal(false)} onSaved={loadData} />

      <FarmerSubpageHeader title={t("myStock")} subtitle={t("myStockSub")} />

      <Card className="p-5">
        <h3 className="text-sm font-bold text-[#174D35] dark:text-emerald-200 mb-3 flex items-center gap-2">
          <Plus className="w-4 h-4" /> {t("addListingBtn")}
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
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, quantity_kg: Math.max(50, Number(f.quantity_kg) - 50) }))}
                className="min-w-[44px] min-h-[48px] rounded-xl bg-slate-100 dark:bg-slate-800 font-extrabold text-xs"
              >
                -50
              </button>
              <span className="flex-1 text-center font-extrabold text-sm">
                {form.quantity_kg} {t("kgUnit")}
              </span>
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, quantity_kg: Number(f.quantity_kg) + 50 }))}
                className="min-w-[44px] min-h-[48px] rounded-xl bg-[#E8F3EA] text-[#174D35] font-extrabold text-xs"
              >
                +50
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {t("perKgUnit")}
            </label>
            <input
              type="number"
              min={1}
              value={form.expected_price_per_kg}
              onChange={(e) => setForm({ ...form, expected_price_per_kg: e.target.value })}
              placeholder="29"
              className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {t("daysLabel")}
            </label>
            <input
              type="date"
              required
              value={form.ready_date}
              onChange={(e) => setForm({ ...form, ready_date: e.target.value })}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-sm"
            />
          </div>
          <button
            type="submit"
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#238653] text-white text-sm font-extrabold hover:bg-[#174D35]"
          >
            {t("save")}
          </button>
        </form>
      </Card>

      {stocks.length === 0 ? (
        <EmptyState title={t("myStock")} description={t("noSocialFeedNotice")} />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {stocks.map((st) => (
            <Card key={st.id} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-3xl leading-none" aria-hidden="true">
                      {cropEmoji(st.crop_name)}
                    </span>
                    <div>
                      <h4 className="font-extrabold text-base text-[#1D2B24] dark:text-white">
                        {localizeCropName({ name: st.crop_name, name_ta: st.crop_name_ta }, language)}
                      </h4>
                      <p className="text-xs font-bold text-[#174D35] dark:text-emerald-300">
                        {st.quantity_kg} {t("kgUnit")}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(st.id)}
                    className="min-w-[44px] min-h-[44px] rounded-xl text-red-600 hover:bg-red-50 flex items-center justify-center"
                    aria-label={t("deleteBtn")}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-3 p-3 rounded-xl bg-[#F6F8F5] dark:bg-slate-800 text-xs space-y-1">
                  <p>{formatDate(st.ready_date, language)}</p>
                  {st.expected_price_per_quintal && (
                    <p className="font-bold">{formatPerKg(st.expected_price_per_quintal, language)}</p>
                  )}
                </div>
              </div>

              <Link
                to={`/farmer/best-buyers?stock_id=${st.id}`}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#E7A83E] text-[#1D2B24] font-extrabold text-sm hover:bg-amber-400 flex items-center justify-center gap-2"
              >
                <Store className="w-4 h-4" />
                <span>{t("bestBuyers")}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Card>
          ))}
        </div>
      )}

      {interests.length > 0 && (
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#174D35] dark:text-emerald-200">{t("bestBuyers")}</h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {interests.map((it) => {
              const cleanWa = (it.counterparty_phone || it.dealer_phone || "").replace(/\D/g, "");
              const phone = it.counterparty_phone || it.dealer_phone;
              return (
                <div key={it.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-sm text-[#1D2B24] dark:text-white">
                      {it.dealer_business_name} ({localizeMandiName(it.mandi_name, language)})
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {localizeCropName(it.crop_name, language)} • {it.quantity_kg} {t("kgUnit")} •{" "}
                      <span className="font-bold text-[#174D35] dark:text-emerald-300">
                        {localizeStatus(it.status, language)}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {it.status === "pending" && it.initiator === "dealer" && (
                      <>
                        <button
                          type="button"
                          onClick={() => respondInterest(it.id, "accepted")}
                          className="min-h-[44px] px-4 rounded-xl bg-[#238653] text-white text-xs font-bold flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-4 h-4" /> {t("yesAccept")}
                        </button>
                        <button
                          type="button"
                          onClick={() => respondInterest(it.id, "declined")}
                          className="min-h-[44px] px-4 rounded-xl border border-red-200 text-red-700 text-xs font-bold flex items-center gap-1"
                        >
                          <XCircle className="w-4 h-4" /> {t("noDecline")}
                        </button>
                      </>
                    )}

                    {it.status === "accepted" && phone && (
                      <>
                        <a
                          href={`tel:${phone}`}
                          className="min-h-[44px] px-3.5 rounded-xl bg-[#174D35] text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <PhoneCall className="w-4 h-4" /> {t("callDealer")}
                        </a>
                        <a
                          href={`https://wa.me/91${cleanWa.slice(-10)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-[44px] px-3.5 rounded-xl bg-[#25D366] text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <MessageCircle className="w-4 h-4" /> {t("whatsappDealer")}
                        </a>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
