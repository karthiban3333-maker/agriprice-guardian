import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sprout, Loader2, Phone, KeyRound, Sparkles, ArrowLeft, RefreshCw } from "lucide-react";
import PublicNavbar from "../../components/PublicNavbar";
import LanguageToggleButton from "../../components/LanguageToggleButton";
import SpeakButton from "../../components/SpeakButton";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { usePreferences } from "../../context/PreferencesContext";
import { getErrorMessage } from "../../utils/format";

export default function FarmerLoginPage() {
  const { sendOtp, verifyOtp, loginWithPin } = useAuth();
  const { showToast } = useToast();
  const { language, t } = usePreferences();
  const navigate = useNavigate();

  const [mode, setMode] = useState("otp"); // otp | pin
  const [phone, setPhone] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState("");
  const [resendSec, setResendSec] = useState(0);
  const [waking, setWaking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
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

  const helpText =
    mode === "otp"
      ? `${t("farmerLoginTitle")}. ${t("farmerLoginSub")}`
      : `${t("tabOldPin")}. ${t("mobileLabel")}, ${t("pin4DigitLabel")}`;

  const navigateByRole = (u) => {
    if (u?.role === "dealer") navigate("/dealer");
    else navigate("/farmer");
  };

  const handlePinLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await loginWithPin(phone, pinCode);
      showToast(t("loginSuccessToast"));
      navigateByRole(user);
    } catch (err) {
      setError(getErrorMessage(err, language));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOtp = async () => {
    if (!phone.trim() || resendSec > 0) return;
    setError("");
    setSubmitting(true);
    try {
      const res = await sendOtp(phone, "login");
      setOtpSent(true);
      setResendSec(30);
      setDemoOtpHint(res?.demo_mode ? String(res.demo_otp || "123456") : "");
      showToast(t("otpSentToast"));
    } catch (err) {
      setError(getErrorMessage(err, language));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await verifyOtp({ phone, otp: otpCode.trim(), preferred_language: language });
      showToast(t("loginSuccessToast"));
      navigateByRole(user);
    } catch (err) {
      setError(getErrorMessage(err, language));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoPin = () => {
    setMode("pin");
    setPhone("9876543210");
    setPinCode("1234");
  };

  return (
    <div className="min-h-screen bg-[#F6F8F5] dark:bg-slate-950 flex flex-col">
      <PublicNavbar />
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-emerald-900/10 shadow-sm max-w-md w-full p-6 sm:p-7">
          <div className="flex items-center justify-between gap-2 mb-4">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label={t("back")}
              className="min-h-[44px] px-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-[#174D35] dark:text-emerald-200 inline-flex items-center gap-1.5 hover:bg-slate-50"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t("back")}</span>
            </button>
            <div className="flex items-center gap-2">
              <LanguageToggleButton />
              <SpeakButton text={helpText} />
            </div>
          </div>

          <div className="flex items-center gap-3 mb-5">
            <div className="w-12 h-12 rounded-2xl bg-[#E8F3EA] text-[#238653] flex items-center justify-center shrink-0">
              <Sprout className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[#174D35] dark:text-emerald-200">
                {t("farmerLoginTitle")}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t("farmerLoginSub")}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-5 bg-[#F6F8F5] dark:bg-slate-800 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setMode("otp");
                setError("");
              }}
              className={`min-h-[48px] rounded-xl text-xs font-extrabold transition-colors ${
                mode === "otp" ? "bg-[#174D35] text-white" : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {t("tabMobileOtp")}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("pin");
                setError("");
              }}
              className={`min-h-[48px] rounded-xl text-xs font-extrabold transition-colors ${
                mode === "pin" ? "bg-[#174D35] text-white" : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {t("tabOldPin")}
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800 flex items-center justify-between gap-2">
              <span>{error}</span>
              <button
                type="button"
                onClick={mode === "otp" && !otpSent ? handleSendOtp : () => setError("")}
                className="px-2.5 py-1 rounded-lg bg-white border border-red-200 text-red-700 font-extrabold shrink-0 inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> {t("retry")}
              </button>
            </div>
          )}

          {submitting && waking && (
            <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-950 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#E7A83E] shrink-0" />
              <span>{t("serverWaking")}</span>
            </div>
          )}

          {mode === "otp" ? (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  {t("mobileLabel")}
                </label>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    className="flex-1 min-w-0 min-h-[56px] px-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-lg font-bold"
                  />
                  <button
                    type="button"
                    disabled={submitting || !phone.trim() || resendSec > 0}
                    onClick={handleSendOtp}
                    className="min-h-[56px] px-4 rounded-2xl bg-[#174D35] text-white text-xs font-extrabold hover:bg-[#238653] disabled:opacity-60 shrink-0"
                  >
                    {otpSent
                      ? resendSec > 0
                        ? t("otpResendIn", { sec: resendSec })
                        : t("resendOtp")
                      : t("sendOtp")}
                  </button>
                </div>
              </div>

              {otpSent && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                    {t("otp6DigitLabel")}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                    className="w-full min-h-[56px] px-4 rounded-2xl border-2 border-[#238653] dark:bg-slate-800 text-center text-xl font-extrabold tracking-widest"
                  />
                  {demoOtpHint && (
                    <p className="text-xs font-bold text-[#174D35] dark:text-emerald-300 bg-[#E8F3EA] dark:bg-emerald-950/60 px-3 py-1.5 rounded-xl">
                      {t("otpDemoHint", { otp: demoOtpHint })}
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !otpSent || otpCode.trim().length < 6}
                className="w-full min-h-[56px] rounded-2xl bg-[#238653] text-white font-extrabold text-base hover:bg-[#174D35] disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Phone className="w-5 h-5" />}
                <span>{t("verifyAndLogin")}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handlePinLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  {t("mobileLabel")}
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  className="w-full min-h-[56px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-base font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  {t("pin4DigitLabel")}
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  placeholder="••••"
                  className="w-full min-h-[56px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-xl tracking-[0.4em] font-bold text-center"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[56px] rounded-2xl bg-[#238653] text-white font-extrabold text-base hover:bg-[#174D35] disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <KeyRound className="w-5 h-5" />}
                <span>{t("loginWithPin")}</span>
              </button>
            </form>
          )}

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <button
              type="button"
              onClick={() => navigate("/farmer")}
              className="w-full min-h-[56px] rounded-2xl bg-[#E7A83E] text-[#1D2B24] text-sm font-extrabold hover:bg-amber-400 flex items-center justify-center gap-2"
            >
              <Sparkles className="w-5 h-5" /> {t("tryWithoutLogin")}
            </button>
            <button
              type="button"
              onClick={fillDemoPin}
              className="w-full min-h-[44px] rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-semibold hover:bg-[#d8ecdc]"
            >
              {t("demoAccountBtn")}
            </button>
          </div>

          <div className="mt-5 text-center text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
            <p>
              {t("newFarmerPrompt")}{" "}
              <Link to="/register" className="text-[#238653] font-bold hover:underline">
                {t("register")}
              </Link>
            </p>
            <p>
              <Link to="/dealer/login" className="text-[#174D35] dark:text-emerald-300 font-semibold hover:underline">
                {t("dealerLoginLink")}
              </Link>
              {" • "}
              <Link to="/admin/login" className="text-slate-600 dark:text-slate-400 font-semibold hover:underline">
                {t("adminLoginLink")}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
