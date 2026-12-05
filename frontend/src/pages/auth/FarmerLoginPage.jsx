import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sprout, Loader2, Phone, KeyRound, Volume2, Sparkles } from "lucide-react";
import PublicNavbar from "../../components/PublicNavbar";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../utils/format";

export default function FarmerLoginPage() {
  const { sendOtp, verifyOtp, loginWithPin, startGuestSession } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Default: Phone + one OTP (PIN login kept on secondary tab for existing accounts)
  const [mode, setMode] = useState("otp"); // otp | pin
  const [phone, setPhone] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const speakHelp = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const text =
      mode === "otp"
        ? "உங்கள் 10 இலக்க மொபைல் எண்ணை உள்ளிட்டு OTP பெறவும்."
        : "உங்கள் 10 இலக்க மொபைல் எண் மற்றும் 4 இலக்க PIN எண்ணை உள்ளிடவும்.";
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ta-IN";
    window.speechSynthesis.speak(u);
  };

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
      showToast("வணக்கம்! வெற்றிகரமாக உள்நுழைந்துள்ளீர்கள்.");
      navigateByRole(user);
    } catch (err) {
      setError(getErrorMessage(err, "PIN உள்நுழைவு தோல்வி. OTP மூலம் முயலவும்."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOtp = async () => {
    setError("");
    setSubmitting(true);
    try {
      await sendOtp(phone, "login");
      setOtpSent(true);
      showToast("OTP அனுப்பப்பட்டது!");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await verifyOtp({ phone, otp: otpCode });
      showToast("வணக்கம்! உள்நுழைந்துள்ளீர்கள்.");
      navigateByRole(user);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleTryGuest = async () => {
    setSubmitting(true);
    try {
      await startGuestSession({ district: "Coimbatore", preferred_language: "ta" });
      navigate("/farmer");
    } catch (err) {
      setError(getErrorMessage(err));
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
    <div className="min-h-screen bg-[#F6F8F5] flex flex-col">
      <PublicNavbar />
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl border border-emerald-900/10 shadow-sm max-w-md w-full p-7">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-12 h-12 rounded-2xl bg-[#E8F3EA] text-[#238653] flex items-center justify-center">
                <Sprout className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[#174D35]">விவசாயி உள்நுழைவு</h1>
                <p className="text-xs text-slate-500">மொபைல் எண் + 1 OTP (30 நாள் உள்நுழைவு)</p>
              </div>
            </div>
            <button
              type="button"
              onClick={speakHelp}
              title="Hear Tamil Voice Help"
              className="w-12 h-12 rounded-full bg-[#E8F3EA] text-[#174D35] hover:bg-[#d4ebd9] flex items-center justify-center"
            >
              <Volume2 className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-5 bg-[#F6F8F5] p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setMode("otp");
                setError("");
              }}
              className={`min-h-[48px] rounded-xl text-xs font-extrabold transition-colors ${
                mode === "otp" ? "bg-[#174D35] text-white" : "text-slate-600"
              }`}
            >
              மொபைல் OTP
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("pin");
                setError("");
              }}
              className={`min-h-[48px] rounded-xl text-xs font-extrabold transition-colors ${
                mode === "pin" ? "bg-[#174D35] text-white" : "text-slate-600"
              }`}
            >
              பழைய PIN உள்நுழைவு
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {mode === "otp" ? (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  மொபைல் எண் / Mobile Number
                </label>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    className="flex-1 min-h-[56px] px-4 rounded-2xl border-2 border-slate-200 text-lg font-bold"
                  />
                  <button
                    type="button"
                    disabled={submitting || !phone.trim()}
                    onClick={handleSendOtp}
                    className="min-h-[56px] px-4 rounded-2xl bg-[#174D35] text-white text-xs font-extrabold hover:bg-[#238653] disabled:opacity-60"
                  >
                    {otpSent ? "மீண்டும் OTP" : "OTP அனுப்பு"}
                  </button>
                </div>
              </div>

              {otpSent && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    6-இலக்க OTP
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    className="w-full min-h-[56px] px-4 rounded-2xl border-2 border-[#238653] text-center text-xl font-extrabold tracking-widest"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !otpSent}
                className="w-full min-h-[56px] rounded-2xl bg-[#238653] text-white font-extrabold text-base hover:bg-[#174D35] disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Phone className="w-5 h-5" />}
                <span>சரிபார்த்து உள்நுழைய</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handlePinLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  மொபைல் எண் / Mobile Number
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  className="w-full min-h-[56px] px-4 rounded-2xl border border-slate-200 text-base font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  4-இலக்க PIN
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  placeholder="••••"
                  className="w-full min-h-[56px] px-4 rounded-2xl border border-slate-200 text-xl tracking-[0.4em] font-bold text-center"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[56px] rounded-2xl bg-[#238653] text-white font-extrabold text-base hover:bg-[#174D35] disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <KeyRound className="w-5 h-5" />}
                <span>PIN மூலம் உள்நுழைய</span>
              </button>
            </form>
          )}

          <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
            <button
              type="button"
              onClick={handleTryGuest}
              className="w-full min-h-[56px] rounded-2xl bg-[#E7A83E] text-[#1D2B24] text-sm font-extrabold hover:bg-amber-400 flex items-center justify-center gap-2"
            >
              <Sparkles className="w-5 h-5" /> உள்நுழையாமல் பார்க்க • Try Without Login
            </button>
            <button
              type="button"
              onClick={fillDemoPin}
              className="w-full min-h-[44px] rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-semibold hover:bg-[#d8ecdc]"
            >
              Demo Account (9876543210 • PIN: 1234)
            </button>
          </div>

          <div className="mt-5 text-center text-xs text-slate-600 space-y-1.5">
            <p>
              புதிய விவசாயி?{" "}
              <Link to="/register" className="text-[#238653] font-bold hover:underline">
                பதிவு செய்ய • Register
              </Link>
            </p>
            <p>
              <Link to="/dealer/login" className="text-[#174D35] font-semibold hover:underline">
                Mandi Dealer Login
              </Link>
              {" • "}
              <Link to="/admin/login" className="text-slate-600 font-semibold hover:underline">
                Admin Login
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
