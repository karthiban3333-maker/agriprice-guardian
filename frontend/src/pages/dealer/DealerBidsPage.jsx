import React, { useEffect, useState } from "react";
import { Plus, Trash2, IndianRupee, Clock, AlertTriangle, CheckCircle2, PauseCircle, PlayCircle } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getT } from "../../utils/i18n";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState, EmptyState } from "../../components/UI";

export default function DealerBidsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const lang = user?.preferred_language || "ta";
  const t = getT(lang);

  const [profile, setProfile] = useState(null);
  const [bids, setBids] = useState([]);
  const [crops, setCrops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    crop_id: "",
    price_per_quintal: "2950",
    price_a_kg: "",
    price_b_kg: "",
    price_c_kg: "",
    min_qty_kg: "50",
    max_qty_kg: "5000",
    grade: "ANY",
  });

  // + Custom crop drawer
  const [showCustomCrop, setShowCustomCrop] = useState(false);
  const [customCrop, setCustomCrop] = useState({ name: "", name_ta: "", variety: "Local" });

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [pRes, bRes, cRes] = await Promise.all([
        api.get("/api/dealer/profile"),
        api.get("/api/dealer/bids"),
        api.get("/api/crops"),
      ]);
      setProfile(pRes.data);
      setBids(bRes.data || []);
      const cList = cRes.data || [];
      setCrops(cList);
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

  const rsPerKg = form.price_per_quintal ? (Number(form.price_per_quintal) / 100).toFixed(2) : "0.00";

  const handlePricePerKgChange = (kgVal) => {
    if (kgVal === "") {
      setForm({ ...form, price_per_quintal: "" });
      return;
    }
    const qtl = Math.round(Number(kgVal) * 100);
    setForm({ ...form, price_per_quintal: String(qtl) });
  };

  const handleAddCustomCrop = async (e) => {
    e.preventDefault();
    if (!customCrop.name.trim()) return;
    try {
      const res = await api.post("/api/crops/custom", customCrop);
      const created = res.data;
      setCrops((prev) => (prev.some((c) => c.id === created.id) ? prev : [...prev, created]));
      setForm((f) => ({ ...f, crop_id: created.id }));
      setCustomCrop({ name: "", name_ta: "", variety: "Local" });
      setShowCustomCrop(false);
      showToast(`Crop ready: ${created.name}${created.name_ta ? ` (${created.name_ta})` : ""}`);
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const handlePostBid = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/api/dealer/bids", {
        crop_id: form.crop_id,
        price_per_quintal: Number(form.price_per_quintal),
        price_a: form.price_a_kg ? Math.round(Number(form.price_a_kg) * 100) : null,
        price_b: form.price_b_kg ? Math.round(Number(form.price_b_kg) * 100) : null,
        price_c: form.price_c_kg ? Math.round(Number(form.price_c_kg) * 100) : null,
        grade: form.grade || "ANY",
        min_qty_kg: Number(form.min_qty_kg),
        max_qty_kg: Number(form.max_qty_kg),
      });
      showToast(lang === "ta" ? "கொள்முதல் விலை வெளியிடப்பட்டது!" : "Buy bid published!");
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (bid) => {
    try {
      await api.patch(`/api/dealer/bids/${bid.id}`, { is_active: !bid.is_active });
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/api/dealer/bids/${id}`);
      showToast("Buy bid removed.");
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  if (loading) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const isApproved = profile?.status === "approved";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#174D35]">{t.dealerBids}</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {profile?.business_name} • {profile?.mandi_name} ({profile?.mandi_district})
          </p>
        </div>
        <span
          className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase ${
            isApproved
              ? "bg-[#E8F3EA] text-[#174D35]"
              : profile?.status === "rejected"
              ? "bg-red-100 text-red-700"
              : "bg-amber-100 text-amber-800"
          }`}
        >
          Status: {profile?.status}
        </span>
      </div>

      {!isApproved && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
          <AlertTriangle className="w-5 h-5 text-[#E7A83E] shrink-0" />
          <p className="font-medium">{t.pendingApprovalBanner}</p>
        </div>
      )}

      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#174D35] flex items-center gap-1.5">
            <IndianRupee className="w-4 h-4" /> Post Today&apos;s Buy Bid (Stored per Quintal)
          </h3>
          <button
            type="button"
            onClick={() => setShowCustomCrop((v) => !v)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-bold hover:bg-[#d7ebdc]"
          >
            <Plus className="w-3.5 h-3.5" /> + Add Crop (EN / தமிழ்)
          </button>
        </div>

        {showCustomCrop && (
          <form onSubmit={handleAddCustomCrop} className="p-4 rounded-xl bg-[#F6F8F5] border border-emerald-900/10 grid sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Crop Name (English)</label>
              <input
                type="text"
                required
                value={customCrop.name}
                onChange={(e) => setCustomCrop({ ...customCrop, name: e.target.value })}
                placeholder="e.g., Brinjal"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Tamil Name (தமிழ்)</label>
              <input
                type="text"
                value={customCrop.name_ta}
                onChange={(e) => setCustomCrop({ ...customCrop, name_ta: e.target.value })}
                placeholder="e.g., கத்திரிக்காய்"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Variety</label>
              <input
                type="text"
                value={customCrop.variety}
                onChange={(e) => setCustomCrop({ ...customCrop, variety: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              />
            </div>
            <button type="submit" className="py-2 px-3 rounded-xl bg-[#174D35] text-white text-xs font-bold">
              Save Crop
            </button>
          </form>
        )}

        <form onSubmit={handlePostBid} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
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
              Rate (₹ / Quintal) • ₹{rsPerKg}/kg
            </label>
            <input
              type="number"
              min={100}
              required
              value={form.price_per_quintal}
              onChange={(e) => setForm({ ...form, price_per_quintal: e.target.value })}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-[#174D35]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t.rsPerKgHelper} (₹ / kg)
            </label>
            <input
              type="number"
              min={1}
              step="0.5"
              value={rsPerKg}
              onChange={(e) => handlePricePerKgChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-[#F6F8F5]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Min (kg)</label>
              <input
                type="number"
                min={10}
                required
                value={form.min_qty_kg}
                onChange={(e) => setForm({ ...form, min_qty_kg: e.target.value })}
                className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Max (kg)</label>
              <input
                type="number"
                min={50}
                required
                value={form.max_qty_kg}
                onChange={(e) => setForm({ ...form, max_qty_kg: e.target.value })}
                className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting || !isApproved}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#238653] text-white text-sm font-bold hover:bg-[#174D35] disabled:opacity-50"
          >
            {submitting ? "Posting..." : "Post Buy Bid"}
          </button>

          <div className="sm:col-span-2 lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Grade A Rate (₹/kg, optional)
              </label>
              <input
                type="number"
                min={1}
                step="0.5"
                placeholder={`Default ₹${rsPerKg}`}
                value={form.price_a_kg}
                onChange={(e) => setForm({ ...form, price_a_kg: e.target.value })}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Grade B Rate (₹/kg, optional)
              </label>
              <input
                type="number"
                min={1}
                step="0.5"
                placeholder={`Default ₹${rsPerKg}`}
                value={form.price_b_kg}
                onChange={(e) => setForm({ ...form, price_b_kg: e.target.value })}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Grade C Rate (₹/kg, optional)
              </label>
              <input
                type="number"
                min={1}
                step="0.5"
                placeholder={`Default ₹${rsPerKg}`}
                value={form.price_c_kg}
                onChange={(e) => setForm({ ...form, price_c_kg: e.target.value })}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Minimum Grade Accepted
              </label>
              <select
                value={form.grade}
                onChange={(e) => setForm({ ...form, grade: e.target.value })}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="ANY">Any (A / B / C)</option>
                <option value="A">Grade A only</option>
                <option value="B">Grade B or above</option>
                <option value="C">Grade C or above</option>
              </select>
            </div>
          </div>
        </form>
      </Card>

      {bids.length === 0 ? (
        <EmptyState title="No active buy bids yet" description="Post your buy price per quintal above to match nearby farmers." />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {bids.map((b) => (
            <Card key={b.id} className={`p-5 ${b.is_flagged ? "border-red-300 bg-red-50/30" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-bold text-base text-[#1D2B24]">
                    {b.crop_name} {b.crop_name_ta ? `(${b.crop_name_ta})` : ""}
                  </h4>
                  <p className="text-xs text-slate-500">{b.variety}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  {b.is_demo && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                      {t.demoBadge}
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      b.is_flagged
                        ? "bg-red-100 text-red-700"
                        : b.is_active
                        ? "bg-[#E8F3EA] text-[#174D35]"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {b.is_flagged ? "Flagged" : b.is_active ? "Active" : "Paused / Expired"}
                  </span>
                </div>
              </div>

              <div className="mt-3 p-3 rounded-xl bg-[#F6F8F5] space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-xl font-extrabold text-[#174D35]">{formatINR(b.price_per_quintal)}/qtl</span>
                  <span className="text-xs font-bold text-[#238653]">₹{b.price_per_kg}/kg</span>
                </div>
                {(b.price_a || b.price_b || b.price_c) && (
                  <div className="flex flex-wrap gap-2 text-[11px] font-semibold text-slate-600">
                    {b.price_a && <span>A: ₹{Math.round(b.price_a / 100)}/kg</span>}
                    {b.price_b && <span>B: ₹{Math.round(b.price_b / 100)}/kg</span>}
                    {b.price_c && <span>C: ₹{Math.round(b.price_c / 100)}/kg</span>}
                  </div>
                )}
              </div>

              <div className="mt-3 text-xs text-slate-600 space-y-1">
                <p>Qty range: {b.min_qty_kg} kg – {b.max_qty_kg} kg</p>
                <p className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Valid until {formatDate(b.valid_until)}
                </p>
                {b.is_flagged && b.flag_reason && (
                  <p className="text-red-700 font-semibold">Flag reason: {b.flag_reason}</p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggleActive(b)}
                  disabled={b.is_flagged || !isApproved}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#174D35] hover:underline disabled:opacity-40"
                >
                  {b.is_active ? <PauseCircle className="w-4 h-4" /> : <PlayCircle className="w-4 h-4" />}
                  <span>{b.is_active ? "Pause" : "Activate"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(b.id)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
