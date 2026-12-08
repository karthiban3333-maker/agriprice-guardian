import React, { useEffect, useState } from "react";
import { Bell, CheckCheck, Check } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { usePreferences } from "../../context/PreferencesContext";
import { formatDate, getErrorMessage } from "../../utils/format";
import { formatPerKg, localizeCropName, localizeMandiName } from "../../utils/i18n";
import { Card, LoadingState, ErrorState, EmptyState } from "../../components/UI";
import FarmerSubpageHeader from "../../components/FarmerSubpageHeader";
import GuestSignInPrompt from "../../components/GuestSignInPrompt";
import { triggerNotificationsRefresh } from "../../components/NotificationBell";

export default function NotificationsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { language, t } = usePreferences();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadNotifications = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/notifications");
      setItems(res.data || []);
    } catch (err) {
      setError(getErrorMessage(err, language));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [user?.id]);

  const markRead = async (id) => {
    try {
      await api.patch(`/api/notifications/${id}/read`);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, status: "read" } : n)));
      triggerNotificationsRefresh();
    } catch (err) {
      showToast(getErrorMessage(err, language), "error");
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch("/api/notifications/read-all");
      setItems((prev) => prev.map((n) => ({ ...n, status: "read" })));
      triggerNotificationsRefresh();
      showToast(t("markAllRead"));
    } catch (err) {
      showToast(getErrorMessage(err, language), "error");
    }
  };

  if (!user) {
    return (
      <div className="space-y-5">
        <FarmerSubpageHeader title={t("notificationsTitle")} subtitle={t("notificationsSub")} />
        <GuestSignInPrompt />
      </div>
    );
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadNotifications} />;

  return (
    <div className="space-y-5">
      <FarmerSubpageHeader
        title={t("notificationsTitle")}
        subtitle={t("notificationsSub")}
        backTo={user?.role === "dealer" ? "/dealer" : "/farmer/more"}
        rightSlot={
          items.length > 0 ? (
            <button
              type="button"
              onClick={markAllRead}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-extrabold hover:bg-[#d8ecdc]"
            >
              <CheckCheck className="w-4 h-4" />
              <span className="hidden sm:inline">{t("markAllRead")}</span>
            </button>
          ) : null
        }
      />

      {items.length === 0 ? (
        <EmptyState title={t("noNotifications")} />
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
                  <h3 className="text-sm font-bold text-[#1D2B24] dark:text-white">{n.title}</h3>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-1">{n.message}</p>
                  <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-slate-500">
                    {n.crop_name && <span>{localizeCropName(n.crop_name, language)}</span>}
                    {n.mandi_name && <span>{localizeMandiName(n.mandi_name, language)}</span>}
                    {n.triggered_price && <span>{formatPerKg(n.triggered_price, language)}</span>}
                    <span>{formatDate(n.created_at, language)}</span>
                  </div>
                </div>
              </div>

              {n.status === "unread" && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="min-h-[44px] inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#238653] text-white text-xs font-bold hover:bg-[#174D35] shrink-0 self-end sm:self-center"
                >
                  <Check className="w-3.5 h-3.5" /> {t("confirm")}
                </button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
