import React, { useEffect, useState } from "react";
import { X, Phone, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { usePreferences } from "../context/PreferencesContext";
import { getErrorMessage } from "../utils/format";
import SpeakButton from "./SpeakButton";
import LanguageToggleButton from "./LanguageToggleButton";

export default function SaveAccountModal({ open, onClose, onSaved, reasonText }) {
  const { sendOtp, verifyOtp } = useAuth();
  const { showToast } = useToast();
  const { language, t } = usePreferences();

  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [otp, setOtp] = useState("");
  const [demoOtpHint, setDemoOtpHint] = useState("");
  const [resendSec, setResendSec] = useState(0);
  const [waking, setWaking] = useState(false);
  const [step, setStep] = useState("phone"); // phone | otp | done
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onWaking = (ev) => setWaking(Boolean(ev.detail));
    window.addEventListener("apg:server-waking", onWaking);
    return () => window.removeEventListener("apg:server-waking", onWaking);
  }, []);

  useEffect(() => {
    if (resendSec <= 0) return undefined;
    const timer = window.setTimeout(() => setResendSec((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSec]);

  if (!open) return null;

  const handleSendOtp = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!phone.trim()) return;
    setError("");
    setBusy(true);
    try {
      const res = await sendOtp(phone, "upgrade_guest");
      setStep("otp");
      setResendSec(30);
      setDemoOtpHint(res?.demo_mode ? String(res.demo_otp || "123456") : "");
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
      const updatedUser = await verifyOtp({
        phone,
        otp: otp.trim(),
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
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800 flex items-center justify-between gap-2">
            <span>{error}</span>
            <button
              type="button"
              onClick={step === "phone" ? handleSendOtp : () => setError("")}
              className="px-2.5 py-1 rounded-lg bg-white border border-red-200 text-red-700 font-extrabold shrink-0 inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" /> {t("retry")}
            </button>
          </div>
        )}

        {busy && waking && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-950 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#E7A83E] shrink-0" />
            <span>{t("serverWaking")}</span>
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
              autoComplete="one-time-code"
              maxLength={6}
              required
              placeholder="123456"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="w-full min-h-[56px] px-4 rounded-2xl border-2 border-[#238653] dark:bg-slate-800 text-center text-xl font-extrabold tracking-widest"
            />
            {demoOtpHint && (
              <p className="text-xs font-bold text-[#174D35] dark:text-emerald-300 bg-[#E8F3EA] dark:bg-emerald-950/60 px-3 py-1.5 rounded-xl">
                {t("otpDemoHint", { otp: demoOtpHint })}
              </p>
            )}
            <button
              type="submit"
              disabled={busy || otp.trim().length < 6}
              className="w-full min-h-[54px] rounded-2xl bg-[#238653] text-white font-extrabold text-sm hover:bg-[#174D35] disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{t("verifyAndLogin")}</span>
            </button>
            <button
              type="button"
              disabled={busy || resendSec > 0}
              onClick={handleSendOtp}
              className="w-full min-h-[44px] rounded-2xl border border-[#174D35]/20 text-[#174D35] dark:text-emerald-200 font-bold text-xs disabled:opacity-60"
            >
              {resendSec > 0 ? t("otpResendIn", { sec: resendSec }) : t("resendOtp")}
            </button>
          </form>
        )}

        {step === "done" && (
          <div className="py-4 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-[#238653] mx-auto" />
            <p className="font-bold text-[#174D35]">{t("accountReadyToast")}</p>
          </div>
        )}
      </div>
    </div>
  );
}
