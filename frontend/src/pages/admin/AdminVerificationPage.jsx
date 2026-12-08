import React, { useEffect, useState } from "react";
import { CheckCircle2, XCircle, Edit3 } from "lucide-react";
import api from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState, EmptyState } from "../../components/UI";

export default function AdminVerificationPage() {
  const { showToast } = useToast();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [editValues, setEditValues] = useState({ min_price: "", max_price: "", modal_price: "", audit_note: "" });

  const loadPending = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/admin/prices", { params: { verification_status: "pending", limit: 100 } });
      setRecords(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPending();
  }, []);

  const handleAction = async (id, statusValue, overrides = {}) => {
    try {
      const res = await api.patch(`/api/admin/prices/${id}/verify`, {
        verification_status: statusValue,
        ...overrides,
      });
      showToast(`Record marked as ${statusValue}. Alerts triggered: ${res.data.alerts_triggered}`);
      setEditing(null);
      loadPending();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const openEdit = (rec) => {
    setEditing(rec);
    setEditValues({
      min_price: rec.min_price,
      max_price: rec.max_price,
      modal_price: rec.modal_price,
      audit_note: "",
    });
  };

  if (loading) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={loadPending} />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#1D2B24]">Data Verification Queue</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Review pending or flagged outlier price records. Verifying a record publishes it to farmers and evaluates price alerts.
        </p>
      </div>

      {records.length === 0 ? (
        <EmptyState
          title="All price records verified"
          description="There are no pending or flagged market price records awaiting review."
        />
      ) : (
        <div className="space-y-4">
          {records.map((r) => (
            <Card key={r.id} className="p-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-900">
                    Pending Review
                  </span>
                  <h3 className="text-base font-bold text-[#1D2B24] mt-1.5">
                    {r.crop_name} ({r.variety}) — {r.mandi_name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {formatDate(r.price_date)} • Source: {r.source}
                  </p>
                  <p className="text-sm font-semibold text-[#174D35] mt-2">
                    Min {formatINR(r.min_price)} | Modal {formatINR(r.modal_price)} | Max {formatINR(r.max_price)}
                  </p>
                  {r.audit_note && (
                    <p className="mt-2 text-xs text-amber-800 bg-amber-50 p-2.5 rounded-xl">
                      <strong>Flag / Audit Trail:</strong> {r.audit_note}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    onClick={() => handleAction(r.id, "verified", { audit_note: "Approved by admin" })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#238653] text-white text-xs font-semibold hover:bg-[#174D35]"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Verify
                  </button>
                  <button
                    onClick={() => openEdit(r)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-semibold hover:bg-[#d8ecdc]"
                  >
                    <Edit3 className="w-4 h-4" /> Correct &amp; Verify
                  </button>
                  <button
                    onClick={() => handleAction(r.id, "rejected", { audit_note: "Rejected as invalid" })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100"
                  >
                    <XCircle className="w-4 h-4" /> Reject
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-[#174D35]">Correct &amp; Verify Price</h3>
            <p className="text-xs text-slate-500">{editing.crop_name} at {editing.mandi_name}</p>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Min</label>
                <input
                  type="number"
                  value={editValues.min_price}
                  onChange={(e) => setEditValues({ ...editValues, min_price: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Modal</label>
                <input
                  type="number"
                  value={editValues.modal_price}
                  onChange={(e) => setEditValues({ ...editValues, modal_price: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Max</label>
                <input
                  type="number"
                  value={editValues.max_price}
                  onChange={(e) => setEditValues({ ...editValues, max_price: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Audit Note</label>
              <input
                type="text"
                value={editValues.audit_note}
                onChange={(e) => setEditValues({ ...editValues, audit_note: e.target.value })}
                placeholder="Reason for correction..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold">
                Cancel
              </button>
              <button
                onClick={() =>
                  handleAction(editing.id, "verified", {
                    min_price: Number(editValues.min_price),
                    max_price: Number(editValues.max_price),
                    modal_price: Number(editValues.modal_price),
                    audit_note: editValues.audit_note || "Corrected and verified by admin",
                  })
                }
                className="px-4 py-2 rounded-xl bg-[#238653] text-white text-xs font-semibold"
              >
                Save &amp; Verify
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
