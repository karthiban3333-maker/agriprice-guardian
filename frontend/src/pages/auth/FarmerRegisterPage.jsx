import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sprout, Loader2, Phone, Volume2 } from "lucide-react";
import PublicNavbar from "../../components/PublicNavbar";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { DISTRICT_COORDS, getErrorMessage } from "../../utils/format";

export default function FarmerRegisterPage() {
  const { sendOtp, verifyOtp } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Signup = name (optional) + phone + one OTP, stay logged in 30 days (no PIN step)
  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    district: "Coimbatore",
    preferred_language: "ta",
  });
  const [step, setStep] = useState("details"); // details | otp
  const [otp, setOtp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const speakHelp = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const text =
      form.preferred_language === "ta"
        ? "உங்கள் 10 இலக்க மொபைல் எண்ணை உள்ளிட்டு OTP பெறவும். பெயர் விருப்பம் மட்டுமே."
        : "Enter your 10-digit mobile number to receive an OTP.";
    const u = new SpeechSynthesisUtterance(text);
    u.lang = form.preferred_language === "ta" ? "ta-IN" : "en-IN";
    window.speechSynthesis.speak(u);
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await sendOtp(form.phone, "login");
      setStep("otp");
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
      const coords = DISTRICT_COORDS[form.district] || DISTRICT_COORDS.Coimbatore;
      await verifyOtp({
        phone: form.phone,
        otp,
        full_name: form.full_name.trim() || undefined,
        district: form.district,
        preferred_language: form.preferred_language,
        latitude: coords.lat,
        longitude: coords.lng,
      });
      showToast("வணக்கம்! உங்கள் கணக்கு தயார்.");
      navigate("/farmer");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F5] flex flex-col">
      <PublicNavbar />
      <div className="flex-1 flex items-center justify-center p-4 py-8">
        <div className="bg-white rounded-3xl border border-emerald-900/10 shadow-sm max-w-lg w-full p-7">
          <div className="flex items-center justify-between gap-2 mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-12 h-12 rounded-2xl bg-[#E8F3EA] text-[#238653] flex items-center justify-center">
                <Sprout className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[#174D35]">விவசாயி பதிவு</h1>
                <p className="text-xs text-slate-500">மொபைல் எண் + 1 OTP மட்டும்</p>
              </div>
            </div>
            <button
              type="button"
              onClick={speakHelp}
              title="Voice Guide"
              className="w-12 h-12 rounded-full bg-[#E8F3EA] text-[#174D35] hover:bg-[#d4ebd9] flex items-center justify-center"
            >
              <Volume2 className="w-5 h-5" />
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {step === "details" ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  மொபைல் எண் / Mobile Number *
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="9876543210"
                  className="w-full min-h-[56px] px-4 rounded-2xl border-2 border-slate-200 text-lg font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  பெயர் (விருப்பம்) / Name (Optional)
                </label>
                <input
                  type="text"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="எ.கா. முருகன்"
                  className="w-full min-h-[50px] px-4 rounded-2xl border border-slate-200 text-base"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  மாவட்டம் / District
                </label>
                <select
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  className="w-full min-h-[50px] px-4 rounded-2xl border border-slate-200 text-base bg-white"
                >
                  {Object.keys(DISTRICT_COORDS).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  மொழி / Language
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, preferred_language: "ta" })}
                    className={`min-h-[52px] rounded-2xl font-extrabold text-sm border ${
                      form.preferred_language === "ta"
                        ? "bg-[#174D35] text-white border-[#174D35]"
                        : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    தமிழ் (Tamil)
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, preferred_language: "en" })}
                    className={`min-h-[52px] rounded-2xl font-extrabold text-sm border ${
                      form.preferred_language === "en"
                        ? "bg-[#174D35] text-white border-[#174D35]"
                        : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[58px] rounded-2xl bg-[#238653] text-white font-extrabold text-base hover:bg-[#174D35] disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Phone className="w-5 h-5" />}
                <span>OTP அனுப்பு • Send OTP</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <p className="text-sm text-slate-600">
                <strong>{form.phone}</strong> எண்ணிற்கு அனுப்பப்பட்ட 6-இலக்க OTP-ஐ உள்ளிடவும்:
              </p>
              <input
                type="text"
                inputMode="numeric"
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="w-full min-h-[60px] px-4 rounded-2xl border-2 border-[#238653] text-center text-2xl font-extrabold tracking-widest"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[58px] rounded-2xl bg-[#238653] text-white font-extrabold text-base hover:bg-[#174D35]"
              >
                {submitting ? "சரிபார்க்கிறது..." : "உறுதி செய் & தொடங்கு"}
              </button>
            </form>
          )}

          <p className="mt-5 text-center text-xs text-slate-600">
            ஏற்கனவே கணக்கு உள்ளதா?{" "}
            <Link to="/login" className="text-[#238653] font-bold hover:underline">
              உள்நுழைய • Farmer Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
