import React, { useEffect, useState } from "react";
import { PhoneCall, MessageCircle, CheckCircle2, XCircle, Clock } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getT } from "../../utils/i18n";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState, EmptyState } from "../../components/UI";

export default function DealerInterestsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const t = getT(user?.preferred_language || "ta");

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadInterests = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/dealer/interests");
      setItems(res.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInterests();
  }, []);

  const handleRespond = async (id, status) => {
    try {
      await api.patch(`/api/dealer/interests/${id}`, { status });
      showToast(`Interest ${status}.`);
      loadInterests();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  if (loading) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={loadInterests} />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#174D35]">{t.dealerInterests}</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Farmer phone numbers become visible only after an interest is accepted by both sides.
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="No interest requests yet"
          description="Wait for farmers to accept your buy bids or express interest from Farmers With Stock."
        />
      ) : (
        <div className="space-y-3">
          {items.map((it) => {
            const cleanWa = (it.counterparty_phone || "").replace(/\D/g, "");
            return (
              <Card key={it.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-base text-[#1D2B24]">
                      {it.crop_name} {it.crop_name_ta ? `(${it.crop_name_ta})` : ""} — {it.quantity_kg} kg
                    </h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        it.status === "accepted"
                          ? "bg-[#E8F3EA] text-[#174D35]"
                          : it.status === "pending"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {it.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Farmer: <strong>{it.farmer_display_name}</strong> ({it.farmer_village ? `${it.farmer_village}, ` : ""}
                    {it.farmer_district}) • Initiated by {it.initiator}
                  </p>
                  {it.price_per_quintal && (
                    <p className="text-xs text-[#238653] font-semibold">
                      Rate: {formatINR(it.price_per_quintal)}/qtl
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {formatDate(it.created_at)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {it.status === "pending" && it.initiator === "farmer" && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRespond(it.id, "accepted")}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#238653] text-white text-xs font-bold hover:bg-[#174D35] flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespond(it.id, "declined")}
                        className="min-h-[42px] px-4 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-bold hover:bg-red-50 flex items-center gap-1.5"
                      >
                        <XCircle className="w-4 h-4" /> Decline
                      </button>
                    </>
                  )}

                  {it.status === "accepted" && it.counterparty_phone && (
                    <>
                      <a
                        href={`tel:${it.counterparty_phone}`}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#174D35] text-white text-xs font-bold hover:bg-[#238653] flex items-center gap-1.5"
                      >
                        <PhoneCall className="w-4 h-4" /> {it.counterparty_phone}
                      </a>
                      <a
                        href={`https://wa.me/${cleanWa}`}
                        target="_blank"
                        rel="noreferrer"
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#25D366] text-white text-xs font-bold hover:bg-[#1fb857] flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-4 h-4" /> WhatsApp
                      </a>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
