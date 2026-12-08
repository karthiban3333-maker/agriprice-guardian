import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  MessageSquare,
  PhoneCall,
  Ticket,
  X,
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { usePreferences } from "../context/PreferencesContext";
import { formatDate, toWhatsAppNumber } from "../utils/format";
import { getT, localizeMandiName } from "../utils/i18n";

export function triggerNotificationsRefresh() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("apg:notifications-refresh"));
  }
}

export default function NotificationBell({ role = "farmer", variant = "light" }) {
  const { user } = useAuth();
  const { language } = usePreferences();
  const navigate = useNavigate();

  const effectiveLang = role === "dealer" ? user?.preferred_language || language || "ta" : language || "ta";
  const tObj = getT(effectiveLang);

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [markingAll, setMarkingAll] = useState(false);
  const [tokenModalInterest, setTokenModalInterest] = useState(null);

  const wrapperRef = useRef(null);

  const hasToken =
    typeof window !== "undefined" && Boolean(localStorage.getItem("apg_token")) && Boolean(user);

  const fetchNotifications = useCallback(async () => {
    if (!hasToken || !["farmer", "dealer"].includes(user?.role)) {
      setItems([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await api.get("/api/notifications");
      const list = Array.isArray(res.data) ? res.data : [];
      setItems(list);
      setUnreadCount(list.filter((n) => n.status === "unread").length);
    } catch {
      // Fail silently on background poll
    }
  }, [hasToken, user?.role]);

  useEffect(() => {
    fetchNotifications();
    const timer = window.setInterval(fetchNotifications, 60000);
    const onRefresh = () => fetchNotifications();
    window.addEventListener("apg:notifications-refresh", onRefresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("apg:notifications-refresh", onRefresh);
    };
  }, [fetchNotifications]);

  // Close desktop dropdown when clicking outside
  useEffect(() => {
    if (!open) return undefined;
    const onDocClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const handleToggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      fetchNotifications();
    }
  };

  const handleMarkAllRead = async () => {
    if (!hasToken) return;
    setMarkingAll(true);
    try {
      await api.patch("/api/notifications/read-all");
      setItems((prev) => prev.map((n) => ({ ...n, status: "read" })));
      setUnreadCount(0);
    } catch {
      // Ignore error
    } finally {
      setMarkingAll(false);
    }
  };

  const isAcceptedTokenNotification = (notif) => {
    const hay = `${notif?.title || ""} ${notif?.message || ""}`.toLowerCase();
    return (
      hay.includes("token") ||
      hay.includes("டோக்கன்") ||
      hay.includes("accepted") ||
      hay.includes("ஏற்கப்பட்டது")
    );
  };

  const handleTapNotification = async (notif) => {
    if (notif.status === "unread" && hasToken) {
      api
        .patch(`/api/notifications/${notif.id}/read`)
        .then(() => {
          setItems((prev) => prev.map((n) => (n.id === notif.id ? { ...n, status: "read" } : n)));
          setUnreadCount((c) => Math.max(0, c - 1));
        })
        .catch(() => {});
    }

    setOpen(false);

    if (isAcceptedTokenNotification(notif)) {
      if (role === "farmer") {
        try {
          const intRes = await api.get("/api/farmer/interests");
          const accepted = (intRes.data || []).find(
            (x) => x.status === "accepted" && x.token_no
          );
          if (accepted) {
            setTokenModalInterest(accepted);
            return;
          }
        } catch {
          // Fall back to Home route
        }
        navigate("/farmer");
        return;
      }
      navigate("/dealer/interests");
      return;
    }

    navigate(role === "dealer" ? "/dealer/notifications" : "/farmer/notifications");
  };

  const latestFive = items.slice(0, 5);
  const viewAllPath = role === "dealer" ? "/dealer/notifications" : "/farmer/notifications";

  const btnStyle =
    variant === "dark"
      ? "bg-white/15 text-white hover:bg-white/25 border-white/20"
      : "bg-white dark:bg-slate-800 text-[#174D35] dark:text-emerald-200 border-emerald-900/15 dark:border-slate-700 hover:bg-[#E8F3EA]";

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-label={tObj.notifBellAria}
        className={`relative min-w-[44px] min-h-[44px] px-2.5 rounded-2xl border inline-flex items-center justify-center transition-colors ${btnStyle}`}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-extrabold flex items-center justify-center shadow">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* Mobile backdrop for bottom sheet */}
          <div
            className="fixed inset-0 z-40 bg-black/40 sm:hidden"
            onClick={() => setOpen(false)}
          />

          <div
            className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl bg-white dark:bg-slate-900 border-t sm:border border-emerald-900/15 dark:border-slate-700 shadow-2xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 sm:rounded-2xl max-h-[80vh] flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-[#F6F8F5] dark:bg-slate-950">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#174D35] dark:text-emerald-300" />
                <span className="font-extrabold text-sm text-[#174D35] dark:text-emerald-200">
                  {tObj.notifications}
                </span>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#E7A83E] text-[#1D2B24] text-[11px] font-extrabold">
                    {unreadCount}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {items.length > 0 && unreadCount > 0 && (
                  <button
                    type="button"
                    disabled={markingAll}
                    onClick={handleMarkAllRead}
                    className="min-h-[36px] px-2.5 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-extrabold inline-flex items-center gap-1 hover:bg-[#d5ebd9]"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>{tObj.notifMarkAllRead}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={tObj.close}
                  className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-200/70 sm:hidden"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 flex-1">
              {!hasToken ? (
                <div className="p-6 text-center text-xs font-semibold text-slate-500">
                  {tObj.notifEmptyShort}
                </div>
              ) : latestFive.length === 0 ? (
                <div className="p-6 text-center text-xs font-semibold text-slate-500">
                  {tObj.notifEmptyShort}
                </div>
              ) : (
                latestFive.map((n) => {
                  const isTokenNotif = isAcceptedTokenNotification(n);
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleTapNotification(n)}
                      className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-[#F6F8F5] dark:hover:bg-slate-800 ${
                        n.status === "unread" ? "bg-[#E8F3EA]/45 dark:bg-emerald-950/30" : ""
                      }`}
                    >
                      <span
                        className={`mt-1.5 w-2.5 h-2.5 rounded-full shrink-0 ${
                          n.status === "unread" ? "bg-[#238653]" : "bg-transparent border border-slate-300"
                        }`}
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-xs font-extrabold text-[#1D2B24] dark:text-white line-clamp-1">
                          {n.title}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                          {n.message}
                        </p>
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-[11px] text-slate-400">
                            {formatDate(n.sent_at || n.created_at, effectiveLang)}
                          </span>
                          {isTokenNotif && (
                            <span className="text-[11px] font-bold text-[#174D35] dark:text-emerald-300 inline-flex items-center gap-1">
                              <Ticket className="w-3 h-3" /> {tObj.notifTokenTapHint}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate(viewAllPath);
                }}
                className="w-full min-h-[44px] rounded-xl bg-[#174D35] text-white text-xs font-extrabold hover:bg-[#238653]"
              >
                {tObj.notifViewAll} →
              </button>
            </div>
          </div>
        </>
      )}

      {/* Token Card Modal when Farmer taps an Accepted Token Notification */}
      {tokenModalInterest && (
        <div className="fixed inset-0 z-[9999] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-5 shadow-2xl border-2 border-[#238653] space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#174D35] text-[#E7A83E] text-xs font-extrabold">
                <Ticket className="w-4 h-4" />
                <span>{tObj.homeTokenAccepted}</span>
              </div>
              <button
                type="button"
                onClick={() => setTokenModalInterest(null)}
                aria-label={tObj.close}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-lg font-extrabold text-[#174D35] dark:text-emerald-200 leading-snug">
              {tObj.homeTokenFormat
                .replace("{mandi}", localizeMandiName(tokenModalInterest.pickup_place || tokenModalInterest.mandi_name, effectiveLang))
                .replace("{date}", formatDate(tokenModalInterest.slot_date, effectiveLang))
                .replace("{slot}", tokenModalInterest.slot_label || tObj.homeTokenNoSlot)
                .replace("{token}", tokenModalInterest.token_no || "-")}
            </p>
            {tokenModalInterest.dealer_business_name && (
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                {tokenModalInterest.dealer_business_name}
              </p>
            )}

            {tokenModalInterest.counterparty_phone && (
              <div className="grid grid-cols-2 gap-3">
                <a
                  href={`tel:${tokenModalInterest.counterparty_phone}`}
                  className="min-h-[52px] rounded-2xl bg-[#174D35] text-white font-extrabold text-sm flex items-center justify-center gap-2 hover:bg-[#238653]"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>{tObj.callDealer}</span>
                </a>
                <a
                  href={`https://wa.me/${toWhatsAppNumber(tokenModalInterest.counterparty_phone)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[52px] rounded-2xl bg-[#25D366] text-white font-extrabold text-sm flex items-center justify-center gap-2 hover:bg-emerald-600"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>{tObj.whatsappDealer}</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
