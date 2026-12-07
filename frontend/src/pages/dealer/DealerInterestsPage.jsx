import React, { useEffect, useState } from "react";
import { PhoneCall, MessageCircle, CheckCircle2, XCircle, Clock, ShieldCheck, ArrowDownCircle, ImageIcon } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getT, localizeDowngradeReason, localizeGrade, localizeStatus } from "../../utils/i18n";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState, EmptyState } from "../../components/UI";

function ProtectedStockPhoto({ photoUrl, alt }) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    if (!photoUrl) return;
    let objUrl = "";
    let active = true;
    api
      .get(photoUrl, { responseType: "blob" })
      .then((res) => {
        if (!active) return;
        objUrl = URL.createObjectURL(res.data);
        setSrc(objUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (objUrl) {
        try {
          URL.revokeObjectURL(objUrl);
        } catch {
          // Ignore
        }
      }
    };
  }, [photoUrl]);

  if (!src) {
    return (
      <div className="w-24 h-20 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
        <ImageIcon className="w-5 h-5" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className="w-24 h-20 rounded-xl object-cover border border-emerald-900/15 shrink-0"
    />
  );
}

export default function DealerInterestsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const lang = user?.preferred_language || "ta";
  const t = getT(lang);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downgradeTarget, setDowngradeTarget] = useState(null);
  const [downgradeForm, setDowngradeForm] = useState({
    final_grade: "C",
    downgrade_reason: "size",
    final_price_kg: "",
  });

  const loadInterests = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/dealer/interests");
      setItems(res.data || []);
    } catch (err) {
      setError(getErrorMessage(err, lang));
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
      showToast(localizeStatus(status, lang));
      loadInterests();
    } catch (err) {
      showToast(getErrorMessage(err, lang), "error");
    }
  };

  const handleConfirmQuality = async (id) => {
    try {
      await api.patch(`/api/dealer/interests/${id}/quality`, { action: "confirm" });
      showToast(lang === "ta" ? "தரம் உறுதி செய்யப்பட்டது!" : "Quality confirmed!");
      loadInterests();
    } catch (err) {
      showToast(getErrorMessage(err, lang), "error");
    }
  };

  const handleSubmitDowngrade = async (e) => {
    e.preventDefault();
    if (!downgradeTarget) return;
    try {
      await api.patch(`/api/dealer/interests/${downgradeTarget.id}/quality`, {
        action: "downgrade",
        final_grade: downgradeForm.final_grade,
        downgrade_reason: downgradeForm.downgrade_reason,
        final_price: downgradeForm.final_price_kg ? Number(downgradeForm.final_price_kg) * 100 : null,
      });
      showToast(lang === "ta" ? "விவசாயிக்கு தரம் மாற்ற தகவல் அனுப்பப்பட்டது." : "Grade update sent to farmer.");
      setDowngradeTarget(null);
      loadInterests();
    } catch (err) {
      showToast(getErrorMessage(err, lang), "error");
    }
  };

  if (loading) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={loadInterests} />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#174D35]">{t.dealerInterests}</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Inspect crop photo &amp; grade accuracy label, accept bids, or report quality checks.
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="No interest requests yet"
          description="Wait for farmers to accept your buy bids or express interest from Farmers With Stock."
        />
      ) : (
        <div className="space-y-4">
          {items.map((it) => {
            const cleanWa = (it.counterparty_phone || "").replace(/\D/g, "");
            const canCheckQuality =
              (it.status === "pending" || it.status === "accepted") &&
              it.quality_status === "pending";

            return (
              <Card key={it.id} className="p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    {it.has_photo && it.photo_url && (
                      <ProtectedStockPhoto photoUrl={it.photo_url} alt={it.crop_name} />
                    )}

                    <div className="space-y-1 min-w-0">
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
                          {localizeStatus(it.status, lang)}
                        </span>
                        {it.quality_status && it.quality_status !== "pending" && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-800">
                            {localizeStatus(it.quality_status, lang)}
                            {it.final_grade ? ` (${it.final_grade})` : ""}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600">
                        Farmer: <strong>{it.farmer_display_name}</strong> ({it.farmer_village ? `${it.farmer_village}, ` : ""}
                        {it.farmer_district}) • Grade: <strong>{localizeGrade(it.farmer_grade, lang)}</strong>
                      </p>

                      {it.farmer_grade_accuracy_label && (
                        <p className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-[#E8F3EA] text-[#174D35]">
                          <ShieldCheck className="w-3.5 h-3.5" /> {it.farmer_grade_accuracy_label}
                        </p>
                      )}

                      {it.price_per_quintal && (
                        <p className="text-xs text-[#238653] font-semibold">
                          Rate: {formatINR(it.price_per_quintal)}/qtl (₹{Math.round(it.price_per_quintal / 100)}/kg)
                        </p>
                      )}
                      {it.downgrade_reason && (
                        <p className="text-xs text-amber-800">
                          Reason: {localizeDowngradeReason(it.downgrade_reason, lang)}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {formatDate(it.created_at, lang)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {it.status === "pending" && it.initiator === "farmer" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRespond(it.id, "accepted")}
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#238653] text-white text-xs font-bold hover:bg-[#174D35] flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" /> {t.yesAccept}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespond(it.id, "declined")}
                          className="min-h-[42px] px-4 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-bold hover:bg-red-50 flex items-center gap-1.5"
                        >
                          <XCircle className="w-4 h-4" /> {t.noDecline}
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
                          href={`https://wa.me/91${cleanWa.slice(-10)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#25D366] text-white text-xs font-bold hover:bg-[#1fb857] flex items-center gap-1.5"
                        >
                          <MessageCircle className="w-4 h-4" /> WhatsApp
                        </a>
                      </>
                    )}
                  </div>
                </div>

                {/* Quality Check Buttons for Dealer */}
                {canCheckQuality && (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleConfirmQuality(it.id)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-extrabold hover:bg-[#d5ebd9] flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>✅ தரம் சரி / Grade OK</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDowngradeTarget(it);
                        setDowngradeForm({
                          final_grade: it.farmer_grade === "A" ? "B" : "C",
                          downgrade_reason: "size",
                          final_price_kg: it.price_per_quintal
                            ? String(Math.max(1, Math.round(it.price_per_quintal / 100) - 3))
                            : "",
                        });
                      }}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-extrabold hover:bg-amber-100 flex items-center gap-1.5"
                    >
                      <ArrowDownCircle className="w-4 h-4" />
                      <span>⬇️ தரம் குறைவு / Grade Lower</span>
                    </button>
                  </div>
                )}

                {downgradeTarget?.id === it.id && (
                  <form onSubmit={handleSubmitDowngrade} className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 grid sm:grid-cols-4 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">New Grade</label>
                      <select
                        value={downgradeForm.final_grade}
                        onChange={(e) => setDowngradeForm({ ...downgradeForm, final_grade: e.target.value })}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                      >
                        <option value="B">B ({t.gradeB})</option>
                        <option value="C">C ({t.gradeC})</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Reason</label>
                      <select
                        value={downgradeForm.downgrade_reason}
                        onChange={(e) => setDowngradeForm({ ...downgradeForm, downgrade_reason: e.target.value })}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                      >
                        <option value="size">{t.reasonSize}</option>
                        <option value="soft">{t.reasonSoft}</option>
                        <option value="spots">{t.reasonSpots}</option>
                        <option value="mixed">{t.reasonMixed}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">New Price (₹/kg)</label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={downgradeForm.final_price_kg}
                        onChange={(e) => setDowngradeForm({ ...downgradeForm, final_price_kg: e.target.value })}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#174D35] text-white text-xs font-bold"
                      >
                        {t.confirm}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDowngradeTarget(null)}
                        className="min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                      >
                        {t.cancel}
                      </button>
                    </div>
                  </form>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
