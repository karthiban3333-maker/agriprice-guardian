import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Store, Loader2, Phone } from "lucide-react";
import PublicNavbar from "../../components/PublicNavbar";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../utils/format";

export default function DealerRegisterPage() {
  const { sendOtp, registerDealer } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mandis, setMandis] = useState([]);
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState("");
  const [resendSec, setResendSec] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (resendSec <= 0) return undefined;
    const t = window.setTimeout(() => setResendSec((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resendSec]);
  const [form, setForm] = useState({
    full_name: "",
    business_name: "",
    mandi_id: "",
    licence_no: "",
    phone: "",
    otp: "",
    pin: "",
    preferred_language: "ta",
  });

  useEffect(() => {
    api.get("/api/mandis").then((res) => {
      setMandis(res.data || []);
      if (res.data?.length > 0) {
        setForm((f) => ({ ...f, mandi_id: res.data[0].id }));
      }
    });
  }, []);

  const handleSendOtp = async () => {
    if (resendSec > 0 || !form.phone.trim()) return;
    setError("");
    setSubmitting(true);
    try {
      const res = await sendOtp(form.phone, "dealer_register");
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await registerDealer({
        phone: form.phone,
        otp: form.otp,
        full_name: form.full_name,
        business_name: form.business_name,
        mandi_id: form.mandi_id,
        licence_no: form.licence_no || undefined,
        preferred_language: form.preferred_language,
        pin: form.pin.length === 4 ? form.pin : undefined,
      });
      showToast("Dealer account submitted for admin approval!");
      navigate("/dealer");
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
        <div className="bg-white rounded-2xl border border-emerald-900/10 shadow-sm max-w-lg w-full p-7">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-11 h-11 rounded-xl bg-[#174D35] text-[#E7A83E] flex items-center justify-center">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#174D35]">மண்டி வியாபாரி பதிவு • Mandi Dealer Registration</h1>
              <p className="text-xs text-slate-500">Verify phone via OTP; Admin approval unlocks buy-bid posting</p>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Owner Name *</label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="e.g., Senthil Nathan"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Business / Shop Name *</label>
                <input
                  type="text"
                  required
                  value={form.business_name}
                  onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                  placeholder="e.g., Kongu Agro Traders"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mandi Location *</label>
                <select
                  required
                  value={form.mandi_id}
                  onChange={(e) => setForm({ ...form, mandi_id: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {mandis.map((m) => (
                    <option key={m.id} value={m.id}>{m.name} ({m.district})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Licence No (Optional)</label>
                <input
                  type="text"
                  value={form.licence_no}
                  onChange={(e) => setForm({ ...form, licence_no: e.target.value })}
                  placeholder="e.g., TN-CBE-1042"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number *</label>
              <div className="flex gap-2">
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="9876543219"
                  className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={submitting || !form.phone.trim() || resendSec > 0}
                  className="min-h-[44px] px-4 rounded-xl bg-[#174D35] text-white text-xs font-bold hover:bg-[#238653] disabled:opacity-60 flex items-center gap-1.5"
                >
                  <Phone className="w-4 h-4" />
                  <span>{otpSent ? (resendSec > 0 ? `Resend (${resendSec}s)` : "Resend OTP") : "Send OTP"}</span>
                </button>
              </div>
            </div>

            {otpSent && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">6-Digit OTP *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={form.otp}
                    onChange={(e) => setForm({ ...form, otp: e.target.value.replace(/\D/g, "").slice(0, 6) })}
                    placeholder="6-digit OTP"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold tracking-widest"
                  />
                  {demoOtpHint && (
                    <p className="mt-1.5 text-xs font-bold text-[#174D35] bg-[#E8F3EA] px-2.5 py-1 rounded-lg">
                      Demo OTP: {demoOtpHint}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">4-Digit PIN (Optional)</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={form.pin}
                    onChange={(e) => setForm({ ...form, pin: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                    placeholder="1234"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold tracking-widest"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !otpSent}
              className="w-full min-h-[48px] py-3 rounded-xl bg-[#238653] text-white font-bold text-sm hover:bg-[#174D35] disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Register &amp; Request Admin Approval</span>
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-600">
            Already registered?{" "}
            <Link to="/dealer/login" className="text-[#238653] font-semibold hover:underline">
              Dealer Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
