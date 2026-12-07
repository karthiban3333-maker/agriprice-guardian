import React, { useState } from "react";
import { X, Phone, CheckCircle2, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { usePreferences } from "../context/PreferencesContext";
import { getErrorMessage } from "../utils/format";
import SpeakButton from "./SpeakButton";
import LanguageToggleButton from "./LanguageToggleButton";
import { confirmFirebaseOtp, startFirebasePhoneOtp } from "../services/firebase";

export default function SaveAccountModal({ open, onClose, onSaved, reasonText }) {
  const { loginWithFirebasePhone } = useAuth();
  const { showToast } = useToast();
  const { language, t } = usePreferences();

  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [otp, setOtp] = useState("");
  const [confirmationResult, setConfirmationResult] = useState(null);
  const [step, setStep] = useState("phone"); // phone | otp | done
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const confirmation = await startFirebasePhoneOtp(phone, "apg-modal-recaptcha", language);
      setConfirmationResult(confirmation);
      setStep("otp");
      showToast(t("otpSentToast"));
    } catch (err) {
      setError(getErrorMessage(err, language));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { idToken } = await confirmFirebaseOtp(confirmationResult, otp);
      const updatedUser = await loginWithFirebasePhone({
        id_token: idToken,
        full_name: fullName.trim() || undefined,
        preferred_language: language,
      });
      setStep("done");
      showToast(t("accountReadyToast"));
      onSaved?.(updatedUser);
      setTimeout(() => onClose?.(), 600);
    } catch (err) {
      setError(getErrorMessage(err, language));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-emerald-900/15 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-lg font-extrabold text-[#174D35] dark:text-emerald-200">
              {t("saveModalTitle")}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {reasonText || t("saveModalSub")}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <SpeakButton text={`${t("saveModalTitle")}. ${reasonText || t("saveModalSub")}`} size="sm" />
            <button
              type="button"
              onClick={onClose}
              aria-label={t("close")}
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex justify-end">
          <LanguageToggleButton />
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {step === "phone" && (
          <form onSubmit={handleSendOtp} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                {t("mobileLabel")}
              </label>
              <input
                type="tel"
                inputMode="numeric"
                required
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[54px] px-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-base font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {t("nameOptionalLabel")}
              </label>
              <input
                type="text"
                placeholder={t("namePlaceholder")}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full min-h-[50px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[54px] rounded-2xl bg-[#238653] text-white font-extrabold text-sm hover:bg-[#174D35] disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Phone className="w-4 h-4" />}
              <span>{t("sendOtp")}</span>
            </button>
          </form>
        )}

        {step === "otp" && (
          <form onSubmit={handleVerifyOtp} className="space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t("otpEnterForPhone", { phone })}
            </p>
            <input
              type="text"
              inputMode="numeric"
              required
              placeholder="123456"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              className="w-full min-h-[56px] px-4 rounded-2xl border-2 border-[#238653] dark:bg-slate-800 text-center text-xl font-extrabold tracking-widest"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[54px] rounded-2xl bg-[#238653] text-white font-extrabold text-sm hover:bg-[#174D35] disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{t("verifyAndLogin")}</span>
            </button>
          </form>
        )}

        {step === "done" && (
          <div className="py-4 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-[#238653] mx-auto" />
            <p className="font-bold text-[#174D35]">{t("accountReadyToast")}</p>
          </div>
        )}
        <div id="apg-modal-recaptcha" />
      </div>
    </div>
  );
}
