import React, { useEffect, useState } from "react";
import { Bell, CheckCheck, Check } from "lucide-react";
import api from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, LoadingState, ErrorState, EmptyState } from "../../components/UI";

export default function NotificationsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pushSupported] = useState(() => typeof window !== "undefined" && "Notification" in window);
  const [pushPerm, setPushPerm] = useState(() =>
    typeof window !== "undefined" && "Notification" in window ? window.Notification.permission : "unsupported"
  );

  const loadNotifications = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/notifications");
      setItems(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markRead = async (id) => {
    try {
      await api.patch(`/api/notifications/${id}/read`);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, status: "read" } : n)));
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch("/api/notifications/read-all");
      setItems((prev) => prev.map((n) => ({ ...n, status: "read" })));
      showToast("All notifications marked as read.");
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const requestPushPermission = async () => {
    if (!pushSupported) return;
    try {
      const perm = await window.Notification.requestPermission();
      setPushPerm(perm);
      showToast(
        perm === "granted"
          ? "Browser notification permission granted (optional FCM requires Firebase config)."
          : "Push notification permission declined; in-app notifications remain active.",
        "info"
      );
    } catch {
      // Ignore
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadNotifications} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#174D35]">Notifications</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            In-app price alert deliveries with deduplication across price records.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {pushSupported && pushPerm !== "granted" && (
            <button
              onClick={requestPushPermission}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Enable Browser Push (Optional)
            </button>
          )}
          <button
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-semibold hover:bg-[#d8ecdc]"
          >
            <CheckCheck className="w-4 h-4" /> Mark All Read
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="Create a price alert or wait for new verified mandi prices to match your targets."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card
              key={n.id}
              className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.status === "unread" ? "border-l-4 border-l-[#E7A83E] bg-amber-50/20" : ""
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`p-2.5 rounded-xl shrink-0 ${
                    n.status === "unread" ? "bg-[#E7A83E]/20 text-amber-800" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-[#1D2B24]">{n.title}</h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        n.status === "unread" ? "bg-[#E7A83E]/25 text-amber-900" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {n.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 mt-1">{n.message}</p>
                  <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-slate-500">
                    {n.crop_name && <span>Crop: {n.crop_name}</span>}
                    {n.mandi_name && <span>Mandi: {n.mandi_name}</span>}
                    {n.triggered_price && <span>Price: {formatINR(n.triggered_price)}/qtl</span>}
                    <span>Date: {formatDate(n.created_at)}</span>
                  </div>
                </div>
              </div>

              {n.status === "unread" && (
                <button
                  onClick={() => markRead(n.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#238653] text-white text-xs font-semibold hover:bg-[#174D35] shrink-0 self-end sm:self-center"
                >
                  <Check className="w-3.5 h-3.5" /> Mark Read
                </button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
