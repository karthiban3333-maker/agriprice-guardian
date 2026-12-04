import React, { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import api from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, LoadingState, ErrorState } from "../../components/UI";

export default function AdminPricesPage() {
  const { showToast } = useToast();
  const [prices, setPrices] = useState([]);
  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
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

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [pRes, cRes, mRes] = await Promise.all([
        api.get("/api/admin/prices", { params: { verification_status: statusFilter || undefined, limit: 100 } }),
        api.get("/api/crops"),
        api.get("/api/mandis"),
      ]);
      setPrices(pRes.data);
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

  if (loading) return <LoadingState />;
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
              {prices.map((p) => (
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
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
