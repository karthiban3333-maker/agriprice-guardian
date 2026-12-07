import React from "react";
import { AlertTriangle, Inbox, Loader2, ShieldAlert } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";

export function Card({ children, className = "" }) {
  return (
    <div
      className={`bg-[var(--apg-surface)] text-[var(--apg-text)] rounded-2xl border border-emerald-900/10 dark:border-emerald-200/10 shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, accent = "green" }) {
  const accentStyles = {
    green: "bg-[#E8F3EA] text-[#238653] dark:bg-emerald-900/40 dark:text-emerald-300",
    amber: "bg-amber-50 text-[#C68618] dark:bg-amber-900/30 dark:text-amber-300",
    forest: "bg-[#174D35] text-white",
    red: "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-300",
  };
  return (
    <Card className="p-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{title}</p>
        <p className="mt-1.5 text-2xl font-bold text-[#1D2B24] dark:text-emerald-50 truncate">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`p-3 rounded-xl shrink-0 ${accentStyles[accent] || accentStyles.green}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </Card>
  );
}

export function SkeletonDashboard() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading content">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
        ))}
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="h-72 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
        <div className="h-72 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
      </div>
    </div>
  );
}

export function LoadingState({ message }) {
  const { t } = usePreferences();
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <Loader2 className="w-8 h-8 text-[#238653] animate-spin mb-3" />
      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
        {message || t("loadingText")}
      </p>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  const { t } = usePreferences();
  return (
    <Card className="p-6 sm:p-8 text-center border-red-200 bg-red-50/40 dark:bg-red-950/20">
      <AlertTriangle className="w-8 h-8 text-red-600 mx-auto mb-3" />
      <p className="text-sm font-semibold text-red-900 dark:text-red-200 mb-1">
        {t("unableToLoad")}
      </p>
      <p className="text-sm text-red-700 dark:text-red-300 mb-4">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#174D35] text-white text-sm font-bold hover:bg-[#238653]"
        >
          {t("retry")}
        </button>
      )}
    </Card>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <Card className="p-10 text-center">
      <Inbox className="w-10 h-10 text-slate-300 mx-auto mb-3" />
      <h3 className="text-base font-semibold text-[#1D2B24]">{title}</h3>
      {description && <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

export function DataSourceBanner({ text }) {
  const { t } = usePreferences();
  return (
    <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-xs font-medium text-amber-900">
      <ShieldAlert className="w-4 h-4 text-[#E7A83E] shrink-0" />
      <span>{text || t("demoNotice")}</span>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel, onConfirm, onCancel, danger = false }) {
  const { t } = usePreferences();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[9998] bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 dark:border-slate-700">
        <h3 className="text-lg font-bold text-[#1D2B24] dark:text-slate-100">{title}</h3>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">{message}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t("cancel")}
          </button>
          <button
            onClick={onConfirm}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-white ${
              danger ? "bg-red-600 hover:bg-red-700" : "bg-[#238653] hover:bg-[#174D35]"
            }`}
          >
            {confirmLabel || t("confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}
