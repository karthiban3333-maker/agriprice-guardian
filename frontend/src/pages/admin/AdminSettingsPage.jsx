import React, { useEffect, useState } from "react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState } from "../../components/UI";

export default function AdminSettingsPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHealth = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/health");
      setHealth(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHealth();
  }, []);

  if (loading) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={loadHealth} />;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#1D2B24]">System Settings &amp; Integration Status</h2>
        <p className="text-xs text-slate-600 mt-0.5">Server-side configuration status (credentials are never exposed to the browser).</p>
      </div>

      <Card className="p-6 space-y-4 text-sm">
        <div className="flex justify-between py-2 border-b border-slate-100">
          <span className="text-slate-600">Signed-In Administrator</span>
          <span className="font-semibold">{user?.email}</span>
        </div>
        <div className="flex justify-between py-2 border-b border-slate-100">
          <span className="text-slate-600">Database Engine Mode</span>
          <span className="font-semibold uppercase text-[#238653]">{health?.database_mode}</span>
        </div>
        <div className="flex justify-between py-2 border-b border-slate-100">
          <span className="text-slate-600">Official data.gov.in AGMARKNET Key</span>
          <span className="font-semibold">{health?.govt_api_configured ? "Configured" : "Not Configured (Using CSV & Pilot Demo)"}</span>
        </div>
        <div className="flex justify-between py-2">
          <span className="text-slate-600">Firebase Cloud Messaging (Optional Push)</span>
          <span className="font-semibold">{health?.fcm_configured ? "Configured" : "In-App Notifications Active (FCM Optional)"}</span>
        </div>
      </Card>
    </div>
  );
}
