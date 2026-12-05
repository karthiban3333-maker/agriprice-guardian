import React, { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import api from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState, EmptyState } from "../../components/UI";

export default function AdminPricesPage() {
  const { showToast } = useToast();
  const [prices, setPrices] = useState([]);
  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [refPrices, setRefPrices] = useState([]);
  const [refForm, setRefForm] = useState({
    crop_id: "",
    reference_type: "MSP / Official Reference",
    price_inr_per_quintal: "",
    source_name: "",
    source_url: "",
    effective_from: new Date().toISOString().slice(0, 10),
  });
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    crop_id: "",
    mandi_id: "",
    min_price: "2500",
    max_price: "3000",
    modal_price: "2850",
    arrival_quantity: "190",
    price_date: new Date().toISOString().slice(0, 10),
    source: "Admin Manual Entry (Demo)",
  });

  const [catalogLoaded, setCatalogLoaded] = useState(false);

  const loadCatalog = async () => {
    const [cRes, mRes, rRes] = await Promise.allSettled([
      api.get("/api/crops"),
      api.get("/api/mandis"),
      api.get("/api/admin/reference-prices"),
    ]);
    if (cRes.status === "fulfilled") {
      const cList = Array.isArray(cRes.value.data) ? cRes.value.data : [];
      setCrops(cList);
      if (cList.length > 0) {
        setForm((f) => ({ ...f, crop_id: f.crop_id || cList[0].id }));
        setRefForm((rf) => ({ ...rf, crop_id: rf.crop_id || cList[0].id }));
      }
    }
    if (mRes.status === "fulfilled") {
      const mList = Array.isArray(mRes.value.data) ? mRes.value.data : [];
      setMandis(mList);
      if (mList.length > 0) {
        setForm((f) => ({ ...f, mandi_id: f.mandi_id || mList[0].id }));
      }
    }
    if (rRes.status === "fulfilled") {
      setRefPrices(Array.isArray(rRes.value.data) ? rRes.value.data : []);
    }
    setCatalogLoaded(true);
  };

  const loadData = async () => {
    if (!catalogLoaded) setLoading(true);
    setError("");
    try {
      const [pricesResult] = await Promise.allSettled([
        api.get("/api/admin/prices", { params: { verification_status: statusFilter || undefined, limit: 100 } }),
        catalogLoaded ? Promise.resolve() : loadCatalog(),
      ]);
      if (pricesResult.status === "fulfilled") {
        setPrices(Array.isArray(pricesResult.value.data) ? pricesResult.value.data : []);
      } else {
        setError(getErrorMessage(pricesResult.reason));
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const handleAddPrice = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/api/admin/prices", {
        ...form,
        min_price: Number(form.min_price),
        max_price: Number(form.max_price),
        modal_price: Number(form.modal_price),
        arrival_quantity: form.arrival_quantity ? Number(form.arrival_quantity) : null,
        data_category: "demo",
        verification_status: "verified",
      });
      showToast(`Price added! Alerts triggered: ${res.data.alerts_triggered}`);
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const handleAddReferencePrice = async (e) => {
    e.preventDefault();
    try {
      await api.post("/api/admin/reference-prices", {
        ...refForm,
        price_inr_per_quintal: Number(refForm.price_inr_per_quintal),
        source_url: refForm.source_url || null,
      });
      showToast("Reference price saved with source citation.");
      setRefForm((f) => ({ ...f, price_inr_per_quintal: "", source_name: "", source_url: "" }));
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const handleDeleteRef = async (id) => {
    try {
      await api.delete(`/api/admin/reference-prices/${id}`);
      showToast("Reference price deleted.");
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  if (loading) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#1D2B24]">Market Price Management</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Adding a verified price immediately invokes the backend alert engine for matching farmers.
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="">All Statuses</option>
          <option value="verified">Verified</option>
          <option value="pending">Pending Verification</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      <Card className="p-5">
        <h3 className="text-sm font-bold text-[#174D35] mb-3 flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> Manual Price Update (Triggers Alert Engine)
        </h3>
        <form onSubmit={handleAddPrice} className="grid sm:grid-cols-3 lg:grid-cols-7 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Crop</label>
            <select
              value={form.crop_id}
              onChange={(e) => setForm({ ...form, crop_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              {crops.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Mandi</label>
            <select
              value={form.mandi_id}
              onChange={(e) => setForm({ ...form, mandi_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              {mandis.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Min (₹)</label>
            <input type="number" required value={form.min_price} onChange={(e) => setForm({ ...form, min_price: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Max (₹)</label>
            <input type="number" required value={form.max_price} onChange={(e) => setForm({ ...form, max_price: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Modal (₹)</label>
            <input type="number" required value={form.modal_price} onChange={(e) => setForm({ ...form, modal_price: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
            <input type="date" required value={form.price_date} onChange={(e) => setForm({ ...form, price_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <button type="submit" className="py-2 px-4 rounded-xl bg-[#238653] text-white text-xs font-semibold hover:bg-[#174D35]">
            Publish Price
          </button>
        </form>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F8F5] text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Crop</th>
                <th className="px-4 py-3">Mandi</th>
                <th className="px-4 py-3">Min / Max / Modal</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {prices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8">
                    <EmptyState
                      title="No market price records found"
                      description="No prices match the selected status filter yet. Publish a verified price above or clear the filter."
                    />
                  </td>
                </tr>
              ) : (
                prices.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-bold">{p.crop_name} ({p.variety})</td>
                    <td className="px-4 py-2.5">{p.mandi_name}</td>
                    <td className="px-4 py-2.5">
                      {formatINR(p.min_price)} / {formatINR(p.max_price)} / <strong className="text-[#174D35]">{formatINR(p.modal_price)}</strong>
                    </td>
                    <td className="px-4 py-2.5">{formatDate(p.price_date)}</td>
                    <td className="px-4 py-2.5 text-slate-500">{p.source}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          p.verification_status === "verified"
                            ? "bg-[#E8F3EA] text-[#174D35]"
                            : p.verification_status === "pending"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {p.verification_status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Admin Reference / Support Price Management (Fair Price Meter) */}
      <Card className="p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-[#174D35]">Reference / Support Prices (Fair Price Meter)</h3>
          <p className="text-xs text-slate-500">
            Enter verified official MSP or market benchmark prices with source citations (never hardcoded).
          </p>
        </div>
        <form onSubmit={handleAddReferencePrice} className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Crop</label>
            <select
              value={refForm.crop_id}
              onChange={(e) => setRefForm({ ...refForm, crop_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              {crops.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Type</label>
            <input
              type="text"
              required
              value={refForm.reference_type}
              onChange={(e) => setRefForm({ ...refForm, reference_type: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Price (₹/qtl)</label>
            <input
              type="number"
              min={1}
              required
              value={refForm.price_inr_per_quintal}
              onChange={(e) => setRefForm({ ...refForm, price_inr_per_quintal: e.target.value })}
              placeholder="e.g. 2300"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Source Name *</label>
            <input
              type="text"
              required
              value={refForm.source_name}
              onChange={(e) => setRefForm({ ...refForm, source_name: e.target.value })}
              placeholder="e.g. CACP / GOI MSP"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Source URL</label>
            <input
              type="url"
              value={refForm.source_url}
              onChange={(e) => setRefForm({ ...refForm, source_url: e.target.value })}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <button type="submit" className="py-2 px-4 rounded-xl bg-[#174D35] text-white text-xs font-semibold hover:bg-[#238653]">
            Add Reference
          </button>
        </form>

        {refPrices.length > 0 && (
          <div className="divide-y divide-slate-100 text-xs">
            {refPrices.map((rp) => (
              <div key={rp.id} className="py-2 flex items-center justify-between gap-2">
                <span>
                  <strong>{rp.crop_name}</strong> • {rp.reference_type}: {formatINR(rp.price_inr_per_quintal)}/qtl ({rp.source_name}, {formatDate(rp.effective_from)})
                </span>
                <button onClick={() => handleDeleteRef(rp.id)} className="text-red-600 font-semibold hover:underline">
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
