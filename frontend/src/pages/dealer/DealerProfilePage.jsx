import React, { useEffect, useState } from "react";
import { Store, KeyRound } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getT } from "../../utils/i18n";
import { getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState } from "../../components/UI";

export default function DealerProfilePage() {
  const { user, setPin } = useAuth();
  const { showToast } = useToast();
  const t = getT(user?.preferred_language || "ta");

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newPin, setNewPin] = useState("");

  useEffect(() => {
    api
      .get("/api/dealer/profile")
      .then((res) => setProfile(res.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const handleSetPin = async (e) => {
    e.preventDefault();
    try {
      await setPin(newPin);
      setNewPin("");
      showToast("4-digit PIN updated.");
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  if (loading) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-xl font-bold text-[#174D35]">{t.dealerProfile}</h2>
        <p className="text-xs text-slate-600 mt-0.5">Business verification status and PIN security settings.</p>
      </div>

      <Card className="p-6 space-y-3 text-sm">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
          <div className="w-11 h-11 rounded-xl bg-[#E8F3EA] text-[#174D35] flex items-center justify-center">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-base text-[#1D2B24]">{profile.business_name}</h3>
            <p className="text-xs text-slate-500">
              {profile.mandi_name} ({profile.mandi_district})
            </p>
          </div>
        </div>
        <p>Owner: <strong>{profile.owner_name}</strong></p>
        <p>Verified Mobile: <strong>{profile.owner_phone}</strong></p>
        <p>Licence No: <strong>{profile.licence_no || "Not provided"}</strong></p>
        <p>
          Approval Status:{" "}
          <span className="px-2.5 py-0.5 rounded-full bg-[#E8F3EA] text-[#174D35] text-xs font-bold uppercase">
            {profile.status}
          </span>
        </p>
      </Card>

      <Card className="p-6">
        <h3 className="text-sm font-bold text-[#174D35] mb-3 flex items-center gap-2">
          <KeyRound className="w-4 h-4" /> Set / Update 4-Digit Login PIN
        </h3>
        <form onSubmit={handleSetPin} className="flex gap-3 items-end">
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            pattern="\d{4}"
            required
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder="4 digits"
            className="w-40 min-h-[44px] px-3 rounded-xl border border-slate-200 text-center text-base font-bold tracking-widest"
          />
          <button
            type="submit"
            disabled={newPin.length !== 4}
            className="min-h-[44px] px-5 rounded-xl bg-[#238653] text-white text-sm font-bold hover:bg-[#174D35] disabled:opacity-50"
          >
            Save PIN
          </button>
        </form>
      </Card>
    </div>
  );
}
