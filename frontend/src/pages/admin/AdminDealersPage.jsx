import React, { useEffect, useState } from "react";
import { Store, CheckCircle2, XCircle, Flag, AlertTriangle } from "lucide-react";
import api from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState, EmptyState } from "../../components/UI";

export default function AdminDealersPage() {
  const { showToast } = useToast();
  const [dealers, setDealers] = useState([]);
  const [bids, setBids] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [dRes, bRes] = await Promise.all([api.get("/api/admin/dealers"), api.get("/api/admin/bids")]);
      setDealers(dRes.data || []);
      setBids(bRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const updateDealerStatus = async (id, status) => {
    try {
      await api.patch(`/api/admin/dealers/${id}/status`, { status });
      showToast(`Dealer marked as ${status}.`);
      loadData();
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
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  if (loading) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#1D2B24]">Mandi Dealer Approvals &amp; Bid Moderation</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Approve or reject Mandi Dealers and flag incorrect buy bids into Anomaly Monitoring.
        </p>
      </div>

      <Card className="p-5 space-y-4">
        <h3 className="text-sm font-bold text-[#174D35] flex items-center gap-2">
          <Store className="w-4 h-4" /> Registered Mandi Dealers ({dealers.length})
        </h3>
        {dealers.length === 0 ? (
          <EmptyState title="No mandi dealers registered" description="Registered dealers will appear here for approval." />
        ) : (
          <div className="divide-y divide-slate-100">
            {dealers.map((d) => (
              <div key={d.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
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
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                      d.status === "approved"
                        ? "bg-[#E8F3EA] text-[#174D35]"
                        : d.status === "rejected"
                        ? "bg-red-100 text-red-700"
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
                    <td className="px-3 py-2.5">{b.min_qty_kg}–{b.max_qty_kg} kg</td>
                    <td className="px-3 py-2.5">{formatDate(b.valid_until)}</td>
                    <td className="px-3 py-2.5">
                      {b.is_flagged ? (
                        <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold">Flagged</span>
                      ) : b.is_active ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#E8F3EA] text-[#174D35] text-[10px] font-bold">Active</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">Inactive</span>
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
    </div>
  );
}
