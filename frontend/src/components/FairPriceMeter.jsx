import React, { useEffect, useState } from "react";
import { Gauge, ExternalLink } from "lucide-react";
import api from "../services/api";
import { usePreferences } from "../context/PreferencesContext";
import { formatDate } from "../utils/format";
import { formatPerKg, localizeCropName } from "../utils/i18n";
import { Card } from "./UI";

export default function FairPriceMeter({ cropId, mandiId = "", days = 30 }) {
  const { language, t } = usePreferences();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!cropId) return;
    setLoading(true);
    api
      .get("/api/prices/fair-meter", {
        params: {
          crop_id: cropId,
          mandi_id: mandiId || undefined,
          days,
        },
      })
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [cropId, mandiId, days]);

  if (!cropId || loading || !data) return null;

  const badgeStyle =
    data.status === "Above recent average"
      ? "bg-[#E8F3EA] text-[#174D35]"
      : data.status === "Below recent average"
      ? "bg-red-50 text-red-700"
      : data.status === "Near recent average"
      ? "bg-amber-50 text-amber-800"
      : "bg-slate-100 text-slate-600";

  const pct = Number(data.pct_vs_avg ?? 0);
  const markerPos = Math.max(5, Math.min(95, 50 + pct * 2.25));

  return (
    <Card className="p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Gauge className="w-5 h-5 text-[#238653] shrink-0" />
          <div>
            <h3 className="text-sm font-bold text-[#174D35] dark:text-emerald-300">
              {t("fairPriceMeter")} — {localizeCropName(data.crop, language)}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {data.has_enough_data
                ? language === "ta"
                  ? `கடந்த ${data.period_days} நாள் சராசரியுடன் இன்றைய விலை ஒப்பீடு`
                  : `Latest price compared against ${data.period_days}-day average`
                : t("insufficientData")}
            </p>
          </div>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-bold ${badgeStyle}`}>
          {data.status === "Above recent average"
            ? t("aboveAvg")
            : data.status === "Near recent average"
            ? t("nearAvg")
            : data.status === "Below recent average"
            ? t("belowAvg")
            : t("insufficientData")}
        </span>
      </div>

      {data.has_enough_data && (
        <>
          <div className="pt-1">
            <div className="relative h-3 rounded-full overflow-hidden flex bg-slate-200">
              <div className="w-1/3 bg-red-400/80" />
              <div className="w-1/3 bg-[#E7A83E]/85" />
              <div className="w-1/3 bg-[#238653]" />
              <div
                style={{ left: `calc(${markerPos}% - 6px)` }}
                className="absolute top-0 bottom-0 w-3 rounded-full bg-[#1D2B24] border-2 border-white shadow"
              />
            </div>
            <div className="flex justify-between text-[11px] font-semibold text-slate-500 mt-1.5 gap-2">
              <span>{formatPerKg(data.min_observed, language)}</span>
              <span>
                {language === "ta" ? "சராசரி" : "Avg"}: {formatPerKg(data.recent_avg_price, language)}
              </span>
              <span>{formatPerKg(data.max_observed, language)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
            <span>
              <strong className="text-[#174D35] dark:text-emerald-300">
                {formatPerKg(data.current_price, language)}
              </strong>{" "}
              ({pct >= 0 ? "+" : ""}
              {pct}%, {formatDate(data.latest_date, language)})
            </span>
            {data.reference_price && (
              <span className="inline-flex items-center gap-1.5 text-[11px] bg-[#E8F3EA] text-[#174D35] px-2.5 py-1 rounded-lg font-medium">
                {data.reference_price.reference_type}:{" "}
                <strong>{formatPerKg(data.reference_price.price_inr_per_quintal, language)}</strong>
                {data.reference_price.source_url && (
                  <a
                    href={data.reference_price.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline inline-flex items-center"
                  >
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </span>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
