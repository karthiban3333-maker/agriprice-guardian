import React from "react";
import { Link } from "react-router-dom";
import { Phone } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";
import { Card } from "./UI";

export default function GuestSignInPrompt() {
  const { t } = usePreferences();

  return (
    <Card className="p-6 text-center space-y-4 border-2 border-[#E7A83E]/60">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E8F3EA] text-[#174D35] flex items-center justify-center">
        <Phone className="w-7 h-7" />
      </div>
      <div className="space-y-1">
        <h3 className="text-lg font-extrabold text-[#174D35] dark:text-emerald-200">
          {t("guestLoginPromptTitle")}
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
          {t("guestLoginPromptSub")}
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
        <Link
          to="/login"
          className="min-h-[54px] px-6 rounded-2xl bg-[#238653] text-white font-extrabold text-sm flex items-center justify-center hover:bg-[#174D35]"
        >
          {t("login")}
        </Link>
        <Link
          to="/register"
          className="min-h-[54px] px-6 rounded-2xl bg-[#E7A83E] text-[#1D2B24] font-extrabold text-sm flex items-center justify-center hover:bg-amber-400"
        >
          {t("register")}
        </Link>
      </div>
    </Card>
  );
}
