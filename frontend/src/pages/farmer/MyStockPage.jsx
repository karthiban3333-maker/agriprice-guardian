import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Package,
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
import { getT } from "../../utils/i18n";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState, EmptyState } from "../../components/UI";
import SaveAccountModal from "../../components/SaveAccountModal";

export default function MyStockPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const lang = user?.preferred_language || "ta";
  const t = getT(lang);

  const [crops, setCrops] = useState([]);
  const [stocks, setStocks] = useState([]);
  const [interests, setInterests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showSaveModal, setShowSaveModal] = useState(false);

  const [form, setForm] = useState({
    crop_id: "",
    quantity_kg: "500",
    expected_price_per_quintal: "",
    ready_date: new Date().toISOString().slice(0, 10),
  });

  const loadData = async () => {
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
      await api.post("/api/stock", {
        crop_id: form.crop_id,
        quantity_kg: Number(form.quantity_kg),
        expected_price_per_quintal: form.expected_price_per_quintal
          ? Number(form.expected_price_per_quintal)
          : null,
        ready_date: form.ready_date,
      });
      showToast(lang === "ta" ? "சரக்கு பதிவு செய்யப்பட்டது!" : "Harvest stock saved!");
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/api/stock/${id}`);
      showToast("Stock listing deleted.");
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const respondInterest = async (interestId, status) => {
    if (user?.is_guest) {
      setShowSaveModal(true);
      return;
    }
    try {
      await api.patch(`/api/farmer/interests/${interestId}`, { status });
      showToast(`Request ${status}.`);
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  if (loading) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <SaveAccountModal open={showSaveModal} onClose={() => setShowSaveModal(false)} onSaved={loadData} />

      <div>
        <h2 className="text-xl font-bold text-[#174D35]">{t.myStock}</h2>
        <p className="text-xs text-slate-600 mt-0.5">{t.noSocialFeedNotice}</p>
      </div>

      <Card className="p-5">
        <h3 className="text-sm font-bold text-[#174D35] mb-3 flex items-center gap-2">
          <Plus className="w-4 h-4" /> Add Ready Harvest Stock / அறுவடை சரக்கு சேர்க்க
        </h3>
        <form onSubmit={handleCreate} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Crop / பயிர்</label>
            <select
              value={form.crop_id}
              onChange={(e) => setForm({ ...form, crop_id: e.target.value })}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {crops.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.name_ta ? `(${c.name_ta})` : ""} — {c.variety}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Quantity (kg) • {((Number(form.quantity_kg) || 0) / 100).toFixed(1)} qtl
            </label>
            <input
              type="number"
              min={10}
              required
              value={form.quantity_kg}
              onChange={(e) => setForm({ ...form, quantity_kg: e.target.value })}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Expected ₹/qtl (Optional)
            </label>
            <input
              type="number"
              min={100}
              value={form.expected_price_per_quintal}
              onChange={(e) => setForm({ ...form, expected_price_per_quintal: e.target.value })}
              placeholder="e.g. 2900"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Ready Date</label>
            <input
              type="date"
              required
              value={form.ready_date}
              onChange={(e) => setForm({ ...form, ready_date: e.target.value })}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#238653] text-white text-sm font-bold hover:bg-[#174D35]"
          >
            Save Stock
          </button>
        </form>
      </Card>

      {stocks.length === 0 ? (
        <EmptyState
          title="No harvest stock added yet"
          description="Enter your ready crop quantity above to immediately rank verified buyers by estimated net return."
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {stocks.map((st) => (
            <Card key={st.id} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2.5 rounded-xl bg-[#E8F3EA] text-[#238653]">
                      <Package className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-base text-[#1D2B24]">
                        {st.crop_name} {st.crop_name_ta ? `(${st.crop_name_ta})` : ""}
                      </h4>
                      <p className="text-xs text-slate-500">{st.variety}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(st.id)}
                    className="p-2 rounded-xl text-red-600 hover:bg-red-50"
                    title="Delete stock"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-3 p-3 rounded-xl bg-[#F6F8F5] text-xs space-y-1">
                  <p>
                    Quantity: <strong className="text-sm text-[#174D35]">{st.quantity_kg} kg</strong> ({st.quantity_quintals} qtl)
                  </p>
                  <p>Ready Date: {formatDate(st.ready_date)}</p>
                  {st.expected_price_per_quintal && (
                    <p>Expected: {formatINR(st.expected_price_per_quintal)}/qtl</p>
                  )}
                </div>
              </div>

              <Link
                to={`/farmer/best-buyers?stock_id=${st.id}`}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E7A83E] text-[#1D2B24] font-extrabold text-sm hover:bg-amber-400 flex items-center justify-center gap-2"
              >
                <Store className="w-4 h-4" />
                <span>{t.bestBuyers}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Card>
          ))}
        </div>
      )}

      {interests.length > 0 && (
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#174D35]">Buyer Interest &amp; Contact Handoff</h3>
          <div className="divide-y divide-slate-100">
            {interests.map((it) => {
              const cleanWa = (it.counterparty_phone || "").replace(/\D/g, "");
              return (
                <div key={it.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-sm text-[#1D2B24]">
                      {it.dealer_business_name} ({it.mandi_name})
                    </p>
                    <p className="text-xs text-slate-600">
                      {it.crop_name} • {it.quantity_kg} kg • Status:{" "}
                      <span className="font-bold uppercase text-[#174D35]">{it.status}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {it.status === "pending" && it.initiator === "dealer" && (
                      <>
                        <button
                          type="button"
                          onClick={() => respondInterest(it.id, "accepted")}
                          className="min-h-[40px] px-3.5 rounded-xl bg-[#238653] text-white text-xs font-bold flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-4 h-4" /> Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => respondInterest(it.id, "declined")}
                          className="min-h-[40px] px-3.5 rounded-xl border border-red-200 text-red-700 text-xs font-bold flex items-center gap-1"
                        >
                          <XCircle className="w-4 h-4" /> Decline
                        </button>
                      </>
                    )}

                    {it.status === "accepted" && it.counterparty_phone && (
                      <>
                        <a
                          href={`tel:${it.counterparty_phone}`}
                          className="min-h-[40px] px-3.5 rounded-xl bg-[#174D35] text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <PhoneCall className="w-4 h-4" /> {it.counterparty_phone}
                        </a>
                        <a
                          href={`https://wa.me/${cleanWa}`}
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-[40px] px-3.5 rounded-xl bg-[#25D366] text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <MessageCircle className="w-4 h-4" /> WhatsApp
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
