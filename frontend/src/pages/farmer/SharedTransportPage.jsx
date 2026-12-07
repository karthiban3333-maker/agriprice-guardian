import React, { useEffect, useState } from "react";
import { Truck, Users, Plus, Trash2, ShieldAlert } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useOffline } from "../../context/OfflineContext";
import { usePreferences } from "../../context/PreferencesContext";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { localizeCropName, localizeDistrict, localizeMandiName } from "../../utils/i18n";
import { Card, LoadingState, ErrorState, EmptyState } from "../../components/UI";
import FarmerSubpageHeader from "../../components/FarmerSubpageHeader";
import GuestSignInPrompt from "../../components/GuestSignInPrompt";

export default function SharedTransportPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { isOnline } = useOffline();
  const { language, t } = usePreferences();

  const [pools, setPools] = useState([]);
  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [joinQty, setJoinQty] = useState({});

  const [form, setForm] = useState({
    crop_id: "",
    mandi_id: "",
    target_date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    quantity_quintals: "20",
    estimated_total_truck_cost: "2500",
    notes: "",
  });

  const loadData = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [gRes, cRes, mRes] = await Promise.all([
        api.get("/api/group-sell"),
        api.get("/api/crops"),
        api.get("/api/mandis"),
      ]);
      setPools(gRes.data.pools || []);
      setCrops(cRes.data);
      setMandis(mRes.data);
      if (cRes.data.length > 0 && !form.crop_id) setForm((f) => ({ ...f, crop_id: cRes.data[0].id }));
      if (mRes.data.length > 0 && !form.mandi_id) setForm((f) => ({ ...f, mandi_id: mRes.data[0].id }));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post("/api/group-sell", {
        ...form,
        quantity_quintals: Number(form.quantity_quintals),
        estimated_total_truck_cost: Number(form.estimated_total_truck_cost),
      });
      showToast("Shared transport interest posted.");
      setForm((f) => ({ ...f, notes: "" }));
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const handleJoin = async (poolId) => {
    const qty = Number(joinQty[poolId] || 10);
    try {
      await api.post(`/api/group-sell/${poolId}/join`, { quantity_quintals: qty });
      showToast("Joined shared transport pool! Estimated cost per quintal updated.");
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const handleLeave = async (poolId) => {
    try {
      await api.delete(`/api/group-sell/${poolId}/leave`);
      showToast("Left shared transport pool.");
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const handleDelete = async (poolId) => {
    try {
      await api.delete(`/api/group-sell/${poolId}`);
      showToast("Shared transport post removed.");
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  if (!user) {
    return (
      <div className="space-y-5">
        <FarmerSubpageHeader title={t("sharedTransport")} subtitle={t("sharedTransportSub")} />
        <GuestSignInPrompt />
      </div>
    );
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <FarmerSubpageHeader
        title={`${t("sharedTransport")} — ${localizeDistrict(user?.district || "Coimbatore", language)}`}
        subtitle={t("sharedTransportSub")}
      />

      <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900">
        <ShieldAlert className="w-4 h-4 text-[#E7A83E] shrink-0" />
        <span>
          Coordination Tool Only: No payments, bookings, or guarantees. For privacy, only first name, village, and quantity are visible (no phone numbers).
        </span>
      </div>

      <Card className="p-5">
        <h3 className="text-sm font-bold text-[#174D35] dark:text-emerald-300 mb-3 flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> Post Shared Transport Interest
        </h3>
        <form onSubmit={handleCreate} className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Crop</label>
            <select
              value={form.crop_id}
              onChange={(e) => setForm({ ...form, crop_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white dark:bg-slate-800 dark:border-slate-700"
            >
              {crops.map((c) => (
                <option key={c.id} value={c.id}>{localizeCropName(c, language)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">{t("chooseMandiLabel")}</label>
            <select
              value={form.mandi_id}
              onChange={(e) => setForm({ ...form, mandi_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white dark:bg-slate-800 dark:border-slate-700"
            >
              {mandis.map((m) => (
                <option key={m.id} value={m.id}>{localizeMandiName(m.name, language)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Dispatch Date</label>
            <input
              type="date"
              required
              value={form.target_date}
              onChange={(e) => setForm({ ...form, target_date: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm dark:bg-slate-800 dark:border-slate-700"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Your Qty (qtl)</label>
            <input
              type="number"
              min={1}
              required
              value={form.quantity_quintals}
              onChange={(e) => setForm({ ...form, quantity_quintals: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm dark:bg-slate-800 dark:border-slate-700"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Est. Truck Cost (₹)</label>
            <input
              type="number"
              min={100}
              required
              value={form.estimated_total_truck_cost}
              onChange={(e) => setForm({ ...form, estimated_total_truck_cost: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm dark:bg-slate-800 dark:border-slate-700"
            />
          </div>
          <button
            type="submit"
            disabled={!isOnline}
            className="min-h-[42px] py-2 px-4 rounded-xl bg-[#238653] text-white text-sm font-semibold hover:bg-[#174D35] disabled:opacity-50"
          >
            {isOnline ? "Post Pool" : "Offline"}
          </button>
        </form>
      </Card>

      {pools.length === 0 ? (
        <EmptyState
          title="No shared transport interests in your district yet"
          description="Post your planned dispatch above so nearby farmers can coordinate and split estimated transport charges."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {pools.map((pool) => (
            <Card key={pool.id} className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase text-[#238653]">
                    {pool.crop_name} • {pool.district}
                  </span>
                  <h3 className="text-base font-bold">{pool.mandi_name}</h3>
                  <p className="text-xs text-slate-500">Target Dispatch: {formatDate(pool.target_date)}</p>
                </div>
                {pool.is_owner && (
                  <button
                    onClick={() => handleDelete(pool.id)}
                    disabled={!isOnline}
                    className="p-2 rounded-xl text-red-600 hover:bg-red-50 disabled:opacity-50"
                    title="Delete pool"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-[#F6F8F5] dark:bg-slate-800">
                  <span className="text-slate-500 block">Est. Truck Total</span>
                  <span className="font-bold text-sm">{formatINR(pool.estimated_total_truck_cost)}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F6F8F5] dark:bg-slate-800">
                  <span className="text-slate-500 block">Pooled Qty</span>
                  <span className="font-bold text-sm">{pool.total_quintals} qtl</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#E8F3EA] dark:bg-emerald-900/40">
                  <span className="text-[#174D35] dark:text-emerald-200 block">Est. Split / qtl</span>
                  <span className="font-bold text-sm text-[#174D35] dark:text-emerald-200">
                    {formatINR(pool.estimated_split_cost_per_quintal)}
                  </span>
                </div>
              </div>

              {pool.notes && <p className="text-xs text-slate-600 dark:text-slate-300">{pool.notes}</p>}

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" /> Participants ({pool.participant_count}) — Privacy Protected
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {pool.participants.map((p, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#F6F8F5] dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      {p.first_name} • {p.village} • {p.quantity_quintals} qtl {p.is_self ? "(You)" : ""}
                    </span>
                  ))}
                </div>
              </div>

              {!pool.is_owner && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                  {pool.is_joined ? (
                    <button
                      onClick={() => handleLeave(pool.id)}
                      disabled={!isOnline}
                      className="px-4 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 disabled:opacity-50"
                    >
                      Leave Pool
                    </button>
                  ) : (
                    <>
                      <input
                        type="number"
                        min={1}
                        placeholder="Qty (qtl)"
                        value={joinQty[pool.id] ?? 10}
                        onChange={(e) => setJoinQty({ ...joinQty, [pool.id]: e.target.value })}
                        className="w-24 px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                      />
                      <button
                        onClick={() => handleJoin(pool.id)}
                        disabled={!isOnline}
                        className="px-4 py-2 rounded-xl bg-[#238653] text-white text-xs font-semibold hover:bg-[#174D35] disabled:opacity-50"
                      >
                        Join Pool
                      </button>
                    </>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
