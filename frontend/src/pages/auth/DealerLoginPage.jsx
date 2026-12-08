import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Store, Loader2, KeyRound, Phone } from "lucide-react";
import PublicNavbar from "../../components/PublicNavbar";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../utils/format";

export default function DealerLoginPage() {
  const { sendOtp, verifyOtp, loginWithPin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState("pin");
  const [phone, setPhone] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState("");
  const [resendSec, setResendSec] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  React.useEffect(() => {
    if (resendSec <= 0) return undefined;
    const t = window.setTimeout(() => setResendSec((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resendSec]);

  const handlePinLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await loginWithPin(phone, pinCode);
      if (user.role !== "dealer") {
        setError("This mobile number is registered as a Farmer. Please use Farmer Login.");
        return;
      }
      showToast("Signed in to Mandi Dealer Portal.");
      navigate("/dealer");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOtp = async () => {
    if (resendSec > 0 || !phone.trim()) return;
    setError("");
    setSubmitting(true);
    try {
      const res = await sendOtp(phone, "login");
      setOtpSent(true);
      setResendSec(30);
      setDemoOtpHint(res?.demo_mode ? String(res.demo_otp || "123456") : "");
      showToast("OTP sent!");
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
      if (user.role !== "dealer") {
        setError("No Mandi Dealer account found for this phone. Please register as a Dealer first.");
        return;
      }
      showToast("Signed in to Mandi Dealer Portal.");
      navigate("/dealer");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoDealer = () => {
    setMode("pin");
    setPhone("9876500001");
    setPinCode("1234");
  };

  return (
    <div className="min-h-screen bg-[#F6F8F5] flex flex-col">
      <PublicNavbar />
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-emerald-900/10 shadow-sm max-w-md w-full p-7">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-11 h-11 rounded-xl bg-[#174D35] text-[#E7A83E] flex items-center justify-center">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#174D35]">மண்டி வியாபாரி உள்நுழைவு • Dealer Login</h1>
              <p className="text-xs text-slate-500">Post daily buy bids &amp; connect with local farmers</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-5 bg-[#F6F8F5] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode("pin");
                setError("");
              }}
              className={`min-h-[40px] rounded-lg text-xs font-bold ${
                mode === "pin" ? "bg-[#174D35] text-white" : "text-slate-600"
              }`}
            >
              4-Digit PIN
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("otp");
                setError("");
              }}
              className={`min-h-[40px] rounded-lg text-xs font-bold ${
                mode === "otp" ? "bg-[#174D35] text-white" : "text-slate-600"
              }`}
            >
              Phone OTP
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {mode === "pin" ? (
            <form onSubmit={handlePinLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  மொபைல் எண் / Mobile Number
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876500001"
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  4-Digit PIN
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  placeholder="••••"
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 text-lg tracking-[0.4em] font-bold"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] rounded-xl bg-[#174D35] text-white font-bold text-sm hover:bg-[#238653] flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                <span>Sign In as Mandi Dealer</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mobile Number</label>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876500001"
                    className="flex-1 min-h-[46px] px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={submitting || !phone.trim() || resendSec > 0}
                    className="min-h-[46px] px-4 rounded-xl bg-[#174D35] text-white text-xs font-bold disabled:opacity-60"
                  >
                    {otpSent ? (resendSec > 0 ? `Resend (${resendSec}s)` : "Resend OTP") : "Send OTP"}
                  </button>
                </div>
              </div>
              {otpSent && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">6-Digit OTP</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="6-digit OTP"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 text-center text-base font-bold tracking-widest"
                  />
                  {demoOtpHint && (
                    <p className="text-xs font-bold text-[#174D35] bg-[#E8F3EA] px-3 py-1.5 rounded-xl">
                      Demo OTP / டெமோ OTP: {demoOtpHint}
                    </p>
                  )}
                </div>
              )}
              <button
                type="submit"
                disabled={submitting || !otpSent}
                className="w-full min-h-[48px] rounded-xl bg-[#174D35] text-white font-bold text-sm hover:bg-[#238653] flex items-center justify-center gap-2"
              >
                <Phone className="w-4 h-4" />
                <span>Verify &amp; Sign In</span>
              </button>
            </form>
          )}

          <div className="mt-4 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={fillDemoDealer}
              className="w-full min-h-[42px] py-2 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-semibold hover:bg-[#d8ecdc]"
            >
              Demo Approved Dealer (9876500001 • PIN: 1234)
            </button>
          </div>

          <p className="mt-5 text-center text-xs text-slate-600">
            New Mandi Dealer?{" "}
            <Link to="/dealer/register" className="text-[#238653] font-semibold hover:underline">
              Register Business (Requires Admin Approval)
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
