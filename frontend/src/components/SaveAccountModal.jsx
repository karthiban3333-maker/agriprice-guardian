import React, { useState } from "react";
import { ShieldCheck, Phone, X, Volume2, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/format";

export default function SaveAccountModal({ open, onClose, onSaved }) {
  const { user, sendOtp, verifyOtp } = useAuth();
  const { showToast } = useToast();
  const lang = user?.preferred_language || localStorage.getItem("apg_lang") || "ta";

  const [step, setStep] = useState("phone"); // phone | otp
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState(
    user?.full_name && user.full_name !== "Guest Farmer" ? user.full_name : ""
  );
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const speakPrompt = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const msg =
      lang === "ta"
        ? "உங்கள் 10 இலக்க மொபைல் எண்ணை உள்ளிட்டு OTP பெறவும். பெயர் விருப்பம் மட்டுமே."
        : "Enter your 10-digit mobile number to receive one OTP and save your account.";
    const utter = new SpeechSynthesisUtterance(msg);
    utter.lang = lang === "ta" ? "ta-IN" : "en-IN";
    window.speechSynthesis.speak(utter);
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await sendOtp(phone, "upgrade_guest");
      showToast(lang === "ta" ? "OTP அனுப்பப்பட்டது!" : "OTP sent! Check server console or Demo OTP.");
      setStep("otp");
    } catch (err) {
      setError(getErrorMessage(err, lang === "ta" ? "தகவல் பெற முடியவில்லை. மீண்டும் முயற்சிக்கவும்" : "Could not send OTP."));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await verifyOtp({
        phone,
        otp,
        full_name: fullName.trim() || undefined,
      });
      showToast(lang === "ta" ? "கணக்கு சேமிக்கப்பட்டது!" : "Account saved!");
      if (onSaved) await onSaved();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, lang === "ta" ? "OTP தவறு. மீண்டும் முயற்சிக்கவும்" : "Invalid OTP. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 border border-emerald-900/15 shadow-2xl relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 p-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4 pr-8">
          <div className="w-12 h-12 rounded-2xl bg-[#E8F3EA] text-[#174D35] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-[#174D35]">
              {lang === "ta" ? "உங்கள் மொபைல் எண்" : "Save With Phone"}
            </h3>
            <p className="text-xs text-slate-500">
              {lang === "ta"
                ? "ஒரு OTP மட்டும் — 30 நாட்களுக்கு உள்நுழைவு இருக்கும்"
                : "One OTP only — stay signed in for 30 days"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={speakPrompt}
          className="mb-4 inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-full bg-[#E8F3EA] text-xs font-bold text-[#174D35]"
        >
          <Volume2 className="w-4 h-4" />
          <span>{lang === "ta" ? "குரலில் கேட்க" : "Hear Instructions"}</span>
        </button>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        {step === "phone" ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {lang === "ta" ? "மொபைல் எண் *" : "Mobile Number *"}
              </label>
              <input
                type="tel"
                inputMode="numeric"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="w-full min-h-[56px] px-4 rounded-2xl border-2 border-slate-200 text-lg font-bold tracking-wide focus:border-[#238653] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {lang === "ta" ? "பெயர் (விருப்பம்)" : "Your Name (Optional)"}
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={lang === "ta" ? "எ.கா. முருகன்" : "e.g., Murugan"}
                className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-200 text-base"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[58px] rounded-2xl bg-[#238653] text-white font-extrabold text-base hover:bg-[#174D35] flex items-center justify-center gap-2"
            >
              {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Phone className="w-5 h-5" />}
              <span>{lang === "ta" ? "OTP அனுப்பு" : "Send OTP"}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <p className="text-sm font-semibold text-slate-700">
              {lang === "ta" ? `${phone} எண்ணுக்கு வந்த 6-இலக்க OTP:` : `Enter the 6-digit OTP sent to ${phone}:`}
            </p>
            <input
              type="text"
              inputMode="numeric"
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="123456"
              className="w-full min-h-[60px] px-4 rounded-2xl border-2 border-[#238653] text-2xl tracking-[0.4em] font-extrabold text-center"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[58px] rounded-2xl bg-[#238653] text-white font-extrabold text-base hover:bg-[#174D35] flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-5 h-5 animate-spin" />}
              <span>{lang === "ta" ? "உறுதி செய் & தொடர்" : "Verify & Continue"}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
