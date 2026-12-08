import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Flag,
  MapPin,
  PauseCircle,
  Phone,
  Plus,
  Search,
  Store,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import api from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { formatDate, formatINR, getErrorMessage } from "../../utils/format";
import { Card, EmptyState, ErrorState, SkeletonDashboard } from "../../components/UI";

const EMPTY_MANDI_FORM = {
  name: "",
  name_ta: "",
  district: "Coimbatore",
  state: "Tamil Nadu",
  latitude: "11.0168",
  longitude: "76.9558",
  market_type: "Regulated Mandi",
  contact_phone: "",
};

export default function AdminMandisPage() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab");
  const initialTab = rawTab === "dealers" || rawTab === "pending" ? rawTab : "mandis";

  const [activeTab, setActiveTab] = useState(initialTab);
  const [mandis, setMandis] = useState([]);
  const [dealers, setDealers] = useState([]);
  const [bids, setBids] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [mandiSearch, setMandiSearch] = useState("");
  const [mandiStatusFilter, setMandiStatusFilter] = useState("all");
  const [dealerSearch, setDealerSearch] = useState("");
  const [dealerStatusFilter, setDealerStatusFilter] = useState("all");

  // Add / Edit Mandi
  const [form, setForm] = useState(EMPTY_MANDI_FORM);
  const [editingMandi, setEditingMandi] = useState(null);

  useEffect(() => {
    if (rawTab === "dealers" || rawTab === "pending" || rawTab === "mandis") {
      setActiveTab(rawTab);
    }
  }, [rawTab]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    setSearchParams(tab === "mandis" ? {} : { tab });
  };

  const loadAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [mRes, dRes, bRes] = await Promise.all([
        api.get("/api/mandis", { params: { include_inactive: true } }),
        api.get("/api/admin/dealers"),
        api.get("/api/admin/bids"),
      ]);
      setMandis(mRes.data || []);
      setDealers(dRes.data || []);
      setBids(bRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const pendingDealers = useMemo(
    () => dealers.filter((d) => d.status === "pending"),
    [dealers]
  );

  const filteredMandis = useMemo(() => {
    const q = mandiSearch.trim().toLowerCase();
    return mandis.filter((m) => {
      if (mandiStatusFilter === "active" && !m.is_active) return false;
      if (mandiStatusFilter === "inactive" && m.is_active) return false;
      if (!q) return true;
      return (
        (m.name || "").toLowerCase().includes(q) ||
        (m.name_ta || "").toLowerCase().includes(q) ||
        (m.district || "").toLowerCase().includes(q) ||
        (m.contact_phone || "").toLowerCase().includes(q)
      );
    });
  }, [mandis, mandiSearch, mandiStatusFilter]);

  const filteredDealers = useMemo(() => {
    const q = dealerSearch.trim().toLowerCase();
    return dealers.filter((d) => {
      if (activeTab === "pending" && d.status !== "pending") return false;
      if (activeTab === "dealers" && dealerStatusFilter !== "all" && d.status !== dealerStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (d.business_name || "").toLowerCase().includes(q) ||
        (d.owner_name || "").toLowerCase().includes(q) ||
        (d.owner_phone || "").toLowerCase().includes(q) ||
        (d.mandi_name || "").toLowerCase().includes(q) ||
        (d.mandi_district || "").toLowerCase().includes(q)
      );
    });
  }, [dealers, activeTab, dealerSearch, dealerStatusFilter]);

  const handleAddMandi = async (e) => {
    e.preventDefault();
    try {
      await api.post("/api/admin/mandis", {
        ...form,
        name_ta: form.name_ta.trim() || null,
        contact_phone: form.contact_phone.trim() || null,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        is_active: true,
      });
      showToast("Mandi added to directory.");
      setForm(EMPTY_MANDI_FORM);
      loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const handleSaveEditMandi = async (e) => {
    e.preventDefault();
    if (!editingMandi) return;
    try {
      await api.patch(`/api/admin/mandis/${editingMandi.id}`, {
        name: editingMandi.name,
        name_ta: editingMandi.name_ta?.trim() || null,
        district: editingMandi.district,
        state: editingMandi.state,
        latitude: Number(editingMandi.latitude),
        longitude: Number(editingMandi.longitude),
        market_type: editingMandi.market_type,
        contact_phone: editingMandi.contact_phone?.trim() || null,
      });
      showToast("Mandi updated.");
      setEditingMandi(null);
      loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const toggleMandiActive = async (mandi) => {
    try {
      await api.patch(`/api/admin/mandis/${mandi.id}`, { is_active: !mandi.is_active });
      showToast(`Mandi ${!mandi.is_active ? "activated" : "deactivated"}.`);
      loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const handleDeleteMandi = async (mandi) => {
    if (!window.confirm(`Delete "${mandi.name}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/api/admin/mandis/${mandi.id}`);
      showToast("Mandi deleted.");
      loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const updateDealerStatus = async (id, status) => {
    try {
      await api.patch(`/api/admin/dealers/${id}/status`, { status });
      showToast(`Dealer marked as ${status}.`);
      loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const toggleFlagBid = async (bid) => {
    const nextFlag = !bid.is_flagged;
    const reason = nextFlag ? "Unrealistic / suspicious buy rate flagged by Admin" : "";
    try {
      await api.patch(`/api/admin/bids/${bid.id}/flag`, { is_flagged: nextFlag, flag_reason: reason });
      showToast(nextFlag ? "Bid flagged & sent to Anomaly Monitoring." : "Bid flag removed.");
      loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  if (loading) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={loadAll} />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#1D2B24]">Mandis &amp; Dealers</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Manage regulated mandis (GPS &amp; phone), approve or suspend Mandi Dealers, and moderate buy bids.
        </p>
      </div>

      {/* Tabs: Mandis | Dealers | Pending approvals (count badge) */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => switchTab("mandis")}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors ${
            activeTab === "mandis"
              ? "bg-[#174D35] text-white"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <MapPin className="w-4 h-4" />
          <span>Mandis ({mandis.length})</span>
        </button>

        <button
          type="button"
          onClick={() => switchTab("dealers")}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors ${
            activeTab === "dealers"
              ? "bg-[#174D35] text-white"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Store className="w-4 h-4" />
          <span>Dealers ({dealers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => switchTab("pending")}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors ${
            activeTab === "pending"
              ? "bg-[#174D35] text-white"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Pending approvals</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
              pendingDealers.length > 0
                ? "bg-[#E7A83E] text-[#1D2B24]"
                : "bg-slate-200 text-slate-700"
            }`}
          >
            {pendingDealers.length}
          </span>
        </button>
      </div>

      {/* TAB 1: MANDIS */}
      {activeTab === "mandis" && (
        <div className="space-y-5">
          <Card className="p-5">
            <h3 className="text-sm font-bold text-[#174D35] mb-3">Add Regulated Mandi</h3>
            <form onSubmit={handleAddMandi} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mandi Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Sulur Regulated Market"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Tamil Name</label>
                <input
                  type="text"
                  value={form.name_ta}
                  onChange={(e) => setForm({ ...form, name_ta: e.target.value })}
                  placeholder="சூலூர் சந்தை"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">District *</label>
                <input
                  type="text"
                  required
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Contact Phone</label>
                <input
                  type="tel"
                  value={form.contact_phone}
                  onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                  placeholder="+919876543210"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Latitude *</label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={form.latitude}
                  onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Longitude *</label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={form.longitude}
                  onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Type</label>
                <input
                  type="text"
                  value={form.market_type}
                  onChange={(e) => setForm({ ...form, market_type: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <button
                type="submit"
                className="py-2.5 px-4 rounded-xl bg-[#238653] text-white text-sm font-semibold hover:bg-[#174D35] flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Add Mandi
              </button>
            </form>
          </Card>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={mandiSearch}
                onChange={(e) => setMandiSearch(e.target.value)}
                placeholder="Search mandi name, district, or phone..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
            <select
              value={mandiStatusFilter}
              onChange={(e) => setMandiStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
            >
              <option value="all">All Mandis</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#F6F8F5] text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">Mandi</th>
                    <th className="px-4 py-3">District / State</th>
                    <th className="px-4 py-3">Contact Phone</th>
                    <th className="px-4 py-3">Coordinates</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMandis.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#1D2B24]">{m.name}</p>
                        {m.name_ta && <p className="text-[11px] text-slate-500">{m.name_ta}</p>}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {m.district}, {m.state}
                        <span className="block text-[11px] text-slate-400">{m.market_type}</span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {m.contact_phone ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#174D35]">
                            <Phone className="w-3 h-3" /> {m.contact_phone}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {Number(m.latitude).toFixed(4)}, {Number(m.longitude).toFixed(4)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            m.is_active ? "bg-[#E8F3EA] text-[#174D35]" : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {m.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingMandi({
                                ...m,
                                name_ta: m.name_ta || "",
                                contact_phone: m.contact_phone || "",
                              })
                            }
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleMandiActive(m)}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                          >
                            {m.is_active ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMandi(m)}
                            className="px-2.5 py-1.5 rounded-xl border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2 & 3: DEALERS & PENDING APPROVALS */}
      {(activeTab === "dealers" || activeTab === "pending") && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={dealerSearch}
                onChange={(e) => setDealerSearch(e.target.value)}
                placeholder="Search business, owner, phone, or mandi..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
            {activeTab === "dealers" && (
              <select
                value={dealerStatusFilter}
                onChange={(e) => setDealerStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              >
                <option value="all">All Statuses</option>
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="suspended">Suspended</option>
                <option value="rejected">Rejected</option>
              </select>
            )}
          </div>

          <Card className="p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#174D35] flex items-center gap-2">
              <Store className="w-4 h-4" />
              {activeTab === "pending"
                ? `Pending Dealer Approvals (${filteredDealers.length})`
                : `Registered Mandi Dealers (${filteredDealers.length})`}
            </h3>
            {filteredDealers.length === 0 ? (
              <EmptyState
                title={
                  activeTab === "pending" ? "No pending approvals" : "No mandi dealers match your filter"
                }
                description="Registered dealers will appear here for approval and moderation."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredDealers.map((d) => (
                  <div
                    key={d.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-sm text-[#1D2B24]">
                        {d.business_name}{" "}
                        {d.is_demo && (
                          <span className="ml-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Demo
                          </span>
                        )}
                      </p>
                      <p className="text-slate-600">
                        {d.owner_name} ({d.owner_phone}) • {d.mandi_name} ({d.mandi_district}) • Licence:{" "}
                        {d.licence_no || "N/A"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                          d.status === "approved"
                            ? "bg-[#E8F3EA] text-[#174D35]"
                            : d.status === "rejected"
                            ? "bg-red-100 text-red-700"
                            : d.status === "suspended"
                            ? "bg-slate-200 text-slate-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {d.status}
                      </span>
                      {d.status !== "approved" && (
                        <button
                          type="button"
                          onClick={() => updateDealerStatus(d.id, "approved")}
                          className="px-3 py-1.5 rounded-xl bg-[#238653] text-white font-bold hover:bg-[#174D35] flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                        </button>
                      )}
                      {d.status === "approved" && (
                        <button
                          type="button"
                          onClick={() => updateDealerStatus(d.id, "suspended")}
                          className="px-3 py-1.5 rounded-xl border border-amber-300 text-amber-900 font-bold hover:bg-amber-50 flex items-center gap-1"
                        >
                          <PauseCircle className="w-3.5 h-3.5" /> Suspend
                        </button>
                      )}
                      {d.status !== "rejected" && (
                        <button
                          type="button"
                          onClick={() => updateDealerStatus(d.id, "rejected")}
                          className="px-3 py-1.5 rounded-xl border border-red-200 text-red-700 font-bold hover:bg-red-50 flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {activeTab === "dealers" && (
            <Card className="p-5 space-y-4">
              <h3 className="text-sm font-bold text-[#174D35] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#E7A83E]" /> Dealer Buy Bids Moderation ({bids.length})
              </h3>
              {bids.length === 0 ? (
                <EmptyState title="No dealer buy bids" description="Dealer bids will appear here when posted." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F6F8F5] text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2.5">Crop</th>
                        <th className="px-3 py-2.5">Offer</th>
                        <th className="px-3 py-2.5">Qty Range</th>
                        <th className="px-3 py-2.5">Valid Until</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bids.map((b) => (
                        <tr key={b.id} className={b.is_flagged ? "bg-red-50/40" : ""}>
                          <td className="px-3 py-2.5 font-bold">
                            {b.crop_name} {b.is_demo && <span className="text-[10px] text-amber-700">(Demo)</span>}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-[#174D35]">
                            {formatINR(b.price_per_quintal)}/qtl (₹{b.price_per_kg}/kg)
                          </td>
                          <td className="px-3 py-2.5">
                            {b.min_qty_kg}–{b.max_qty_kg} kg
                          </td>
                          <td className="px-3 py-2.5">{formatDate(b.valid_until)}</td>
                          <td className="px-3 py-2.5">
                            {b.is_flagged ? (
                              <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold">
                                Flagged
                              </span>
                            ) : b.is_active ? (
                              <span className="px-2 py-0.5 rounded-full bg-[#E8F3EA] text-[#174D35] text-[10px] font-bold">
                                Active
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                                Inactive
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <button
                              type="button"
                              onClick={() => toggleFlagBid(b)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold ${
                                b.is_flagged
                                  ? "bg-slate-200 text-slate-700"
                                  : "bg-red-100 text-red-700 hover:bg-red-200"
                              }`}
                            >
                              <Flag className="w-3 h-3" /> {b.is_flagged ? "Unflag" : "Flag Bid"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {/* Edit Mandi Modal */}
      {editingMandi && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-emerald-900/15">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#174D35]">Edit Mandi</h3>
              <button
                type="button"
                onClick={() => setEditingMandi(null)}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditMandi} className="grid sm:grid-cols-2 gap-3 text-sm">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mandi Name *</label>
                <input
                  type="text"
                  required
                  value={editingMandi.name}
                  onChange={(e) => setEditingMandi({ ...editingMandi, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Tamil Name</label>
                <input
                  type="text"
                  value={editingMandi.name_ta}
                  onChange={(e) => setEditingMandi({ ...editingMandi, name_ta: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Contact Phone</label>
                <input
                  type="tel"
                  value={editingMandi.contact_phone}
                  onChange={(e) => setEditingMandi({ ...editingMandi, contact_phone: e.target.value })}
                  placeholder="+919876543210"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">District *</label>
                <input
                  type="text"
                  required
                  value={editingMandi.district}
                  onChange={(e) => setEditingMandi({ ...editingMandi, district: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Market Type</label>
                <input
                  type="text"
                  value={editingMandi.market_type}
                  onChange={(e) => setEditingMandi({ ...editingMandi, market_type: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Latitude *</label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={editingMandi.latitude}
                  onChange={(e) => setEditingMandi({ ...editingMandi, latitude: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Longitude *</label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={editingMandi.longitude}
                  onChange={(e) => setEditingMandi({ ...editingMandi, longitude: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingMandi(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#238653] text-white text-xs font-semibold hover:bg-[#174D35]"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
