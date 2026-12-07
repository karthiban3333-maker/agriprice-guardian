import React from "react";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { usePreferences } from "../context/PreferencesContext";
import SpeakButton from "./SpeakButton";

export default function FarmerSubpageHeader({ title, subtitle, speakText, rightSlot = null }) {
  const navigate = useNavigate();
  const { t } = usePreferences();

  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-start gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label={t("back")}
          className="min-w-[44px] min-h-[44px] rounded-2xl bg-white dark:bg-slate-900 border border-emerald-900/15 text-[#174D35] dark:text-emerald-200 flex items-center justify-center shrink-0 hover:bg-[#E8F3EA]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl font-extrabold text-[#174D35] dark:text-emerald-200 leading-tight">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {rightSlot}
        <SpeakButton text={speakText || `${title}. ${subtitle || ""}`} size="md" />
      </div>
    </div>
  );
}
