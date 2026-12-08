import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sprout, Loader2, Phone, ArrowLeft, RefreshCw } from "lucide-react";
import PublicNavbar from "../../components/PublicNavbar";
import LanguageToggleButton from "../../components/LanguageToggleButton";
import SpeakButton from "../../components/SpeakButton";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { usePreferences } from "../../context/PreferencesContext";
import { DISTRICT_COORDS, getErrorMessage } from "../../utils/format";
import { localizeDistrict } from "../../utils/i18n";

export default function FarmerRegisterPage() {
  const { sendOtp, verifyOtp } = useAuth();
  const { showToast } = useToast();
  const { language, setLanguage, t } = usePreferences();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    district: "Coimbatore",
  });
  const [step, setStep] = useState("details"); // details | otp
  const [otp, setOtp] = useState("");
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

  const helpText = `${t("farmerRegisterTitle")}. ${t("farmerRegisterSub")}`;

  const handleSendOtp = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!form.phone.trim()) return;
    setError("");
    setSubmitting(true);
    try {
      const res = await sendOtp(form.phone, "register");
      setStep("otp");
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
      const coords = DISTRICT_COORDS[form.district] || DISTRICT_COORDS.Coimbatore;
      await verifyOtp({
        phone: form.phone,
        otp: otp.trim(),
        full_name: form.full_name.trim() || undefined,
        district: form.district,
        preferred_language: language,
        latitude: coords.lat,
        longitude: coords.lng,
      });
      showToast(t("accountReadyToast"));
      navigate("/farmer");
    } catch (err) {
      setError(getErrorMessage(err, language));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F5] dark:bg-slate-950 flex flex-col">
      <PublicNavbar />
      <div className="flex-1 flex items-center justify-center p-4 py-8">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-emerald-900/10 shadow-sm max-w-lg w-full p-6 sm:p-7">
          <div className="flex items-center justify-between gap-2 mb-4">
            <button
              type="button"
              onClick={() => (step === "otp" ? setStep("details") : navigate(-1))}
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

          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-[#E8F3EA] text-[#238653] flex items-center justify-center shrink-0">
              <Sprout className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[#174D35] dark:text-emerald-200">
                {t("farmerRegisterTitle")}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t("farmerRegisterSub")}</p>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800 flex items-center justify-between gap-2">
              <span>{error}</span>
              <button
                type="button"
                onClick={step === "details" ? handleSendOtp : () => setError("")}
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

          {step === "details" ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  {t("mobileLabel")} *
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="9876543210"
                  className="w-full min-h-[56px] px-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-lg font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t("nameOptionalLabel")}
                </label>
                <input
                  type="text"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder={t("namePlaceholder")}
                  className="w-full min-h-[52px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-base"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  {t("districtLabel")}
                </label>
                <select
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  className="w-full min-h-[52px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-base bg-white dark:bg-slate-800"
                >
                  {Object.keys(DISTRICT_COORDS).map((d) => (
                    <option key={d} value={d}>
                      {localizeDistrict(d, language)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  {t("languageLabel")}
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setLanguage("ta", { explicit: true })}
                    className={`min-h-[56px] rounded-2xl font-extrabold text-sm border ${language === "ta"
                      ? "bg-[#174D35] text-white border-[#174D35]"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                      }`}
                  >
                    {t("langTamilLabel")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLanguage("en", { explicit: true })}
                    className={`min-h-[56px] rounded-2xl font-extrabold text-sm border ${language === "en"
                      ? "bg-[#174D35] text-white border-[#174D35]"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                      }`}
                  >
                    {t("langEnglishLabel")}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[58px] rounded-2xl bg-[#238653] text-white font-extrabold text-base hover:bg-[#174D35] disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Phone className="w-5 h-5" />}
                <span>{t("sendOtp")}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {t("otpEnterForPhone", { phone: form.phone })}
              </p>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                className="w-full min-h-[60px] px-4 rounded-2xl border-2 border-[#238653] dark:bg-slate-800 text-center text-2xl font-extrabold tracking-widest"
              />
              {demoOtpHint && (
                <p className="text-xs font-bold text-[#174D35] dark:text-emerald-300 bg-[#E8F3EA] dark:bg-emerald-950/60 px-3 py-1.5 rounded-xl">
                  {t("otpDemoHint", { otp: demoOtpHint })}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting || otp.trim().length < 6}
                className="w-full min-h-[58px] rounded-2xl bg-[#238653] text-white font-extrabold text-base hover:bg-[#174D35] disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-5 h-5 animate-spin" />}
                <span>{t("verifyAndLogin")}</span>
              </button>
              <button
                type="button"
                disabled={submitting || resendSec > 0}
                onClick={handleSendOtp}
                className="w-full min-h-[48px] rounded-2xl border border-[#174D35]/20 text-[#174D35] dark:text-emerald-200 font-bold text-xs disabled:opacity-60"
              >
                {resendSec > 0 ? t("otpResendIn", { sec: resendSec }) : t("resendOtp")}
              </button>
            </form>
          )}

          <p className="mt-5 text-center text-xs text-slate-600 dark:text-slate-400">
            <Link to="/login" className="text-[#238653] font-bold hover:underline">
              {t("farmerLoginTitle")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
