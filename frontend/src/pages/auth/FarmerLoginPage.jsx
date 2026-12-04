import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sprout, Loader2, LogIn } from "lucide-react";
import PublicNavbar from "../../components/PublicNavbar";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../utils/format";

export default function FarmerLoginPage() {
  const { loginFarmer } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await loginFarmer(email, password);
      showToast("Signed in to Farmer Dashboard.");
      navigate("/farmer");
    } catch (err) {
      setError(getErrorMessage(err, "Login failed."));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = () => {
    setEmail("farmer@agriprice.in");
    setPassword("Farmer@2026!");
  };

  return (
    <div className="min-h-screen bg-[#F6F8F5] flex flex-col">
      <PublicNavbar />
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-emerald-900/10 shadow-sm max-w-md w-full p-7">
          <div className="flex items-center gap-2.5 mb-6">
            <div className="w-10 h-10 rounded-xl bg-[#E8F3EA] text-[#238653] flex items-center justify-center">
              <Sprout className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#174D35]">Farmer Login</h1>
              <p className="text-xs text-slate-500">Access your mandi prices, profit tools &amp; alerts</p>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="farmer@agriprice.in"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#238653]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#238653]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#238653] text-white font-semibold text-sm hover:bg-[#174D35] disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              <span>Sign In as Farmer</span>
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={fillDemo}
              className="w-full py-2.5 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-semibold hover:bg-[#d8ecdc]"
            >
              Fill Demo Farmer Credentials (farmer@agriprice.in)
            </button>
          </div>

          <div className="mt-5 text-center text-xs text-slate-600 space-y-1.5">
            <p>
              New farmer?{" "}
              <Link to="/register" className="text-[#238653] font-semibold hover:underline">
                Create a free account
              </Link>
            </p>
            <p>
              Are you a system administrator?{" "}
              <Link to="/admin/login" className="text-[#174D35] font-semibold hover:underline">
                Go to Admin Login
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
