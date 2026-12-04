import React, { useEffect, useState } from "react";
import { Gauge, ExternalLink } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { getT } from "../utils/i18n";
import { formatINR, formatDate } from "../utils/format";
import { Card } from "./UI";

export default function FairPriceMeter({ cropId, mandiId = "", days = 30 }) {
  const { user } = useAuth();
  const lang = user?.preferred_language || "en";
  const t = getT(lang);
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

  // Map pct_vs_avg (-20% to +20%) onto 5% to 95% meter marker
  const pct = Number(data.pct_vs_avg ?? 0);
  const markerPos = Math.max(5, Math.min(95, 50 + pct * 2.25));

  return (
    <Card className="p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Gauge className="w-5 h-5 text-[#238653]" />
          <div>
            <h3 className="text-sm font-bold text-[#174D35] dark:text-emerald-300">
              {t.fairPriceMeter} — {lang === "ta" && data.crop?.name_ta ? data.crop.name_ta : data.crop?.name}
            </h3>
            <p className="text-[11px] text-slate-500">
              {data.has_enough_data
                ? `Comparing latest modal price vs ${data.period_days}-day average (${data.observations_count} verified records)`
                : data.message}
            </p>
          </div>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-bold ${badgeStyle}`}>
          {data.status === "Above recent average"
            ? t.aboveAvg
            : data.status === "Near recent average"
            ? t.nearAvg
            : data.status === "Below recent average"
            ? t.belowAvg
            : t.insufficientData}
        </span>
      </div>

      {data.has_enough_data && (
        <>
          {/* Visual Meter Bar */}
          <div className="pt-1">
            <div className="relative h-3 rounded-full overflow-hidden flex bg-slate-200">
              <div className="w-1/3 bg-red-400/80" />
              <div className="w-1/3 bg-[#E7A83E]/85" />
              <div className="w-1/3 bg-[#238653]" />
              <div
                style={{ left: `calc(${markerPos}% - 6px)` }}
                className="absolute top-0 bottom-0 w-3 rounded-full bg-[#1D2B24] border-2 border-white shadow"
                title={`${pct >= 0 ? "+" : ""}${pct}% vs recent average`}
              />
            </div>
            <div className="flex justify-between text-[10px] font-semibold text-slate-500 mt-1">
              <span>Below recent avg ({formatINR(data.min_observed)})</span>
              <span>30d Avg: {formatINR(data.recent_avg_price)}</span>
              <span>Above recent avg ({formatINR(data.max_observed)})</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
            <span>
              Latest Modal: <strong className="text-[#174D35] dark:text-emerald-300">{formatINR(data.current_price)}/qtl</strong>{" "}
              ({pct >= 0 ? "+" : ""}
              {pct}% vs avg, {formatDate(data.latest_date)})
            </span>
            {data.reference_price ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] bg-[#E8F3EA] text-[#174D35] px-2.5 py-1 rounded-lg font-medium">
                {data.reference_price.reference_type}:{" "}
                <strong>{formatINR(data.reference_price.price_inr_per_quintal)}/qtl</strong> ({data.reference_price.source_name})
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
            ) : (
              <span className="text-[11px] text-slate-400">
                No admin reference/support price entered for {data.crop?.name}.
              </span>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
