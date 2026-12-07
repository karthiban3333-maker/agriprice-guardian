import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import api from "../../services/api";
import { usePreferences } from "../../context/PreferencesContext";
import { getErrorMessage } from "../../utils/format";
import { formatPerKg, localizeCropName, localizeDistrict, localizeMandiName } from "../../utils/i18n";
import { Card, LoadingState, ErrorState } from "../../components/UI";
import FarmerSubpageHeader from "../../components/FarmerSubpageHeader";

export default function GlutDetectionPage() {
  const { language, t } = usePreferences();
  const [crops, setCrops] = useState([]);
  const [cropId, setCropId] = useState("");
  const [warningsOnly, setWarningsOnly] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/api/crops").then((res) => setCrops(res.data || [])).catch(() => {});
  }, []);

  const fetchAnomalies = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/anomalies", {
        params: {
          crop_id: cropId || undefined,
          warnings_only: warningsOnly,
        },
      });
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err, language));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnomalies();
  }, [cropId, warningsOnly]);

  return (
    <div className="space-y-5">
      <FarmerSubpageHeader
        title={t("glutTitle")}
        subtitle={t("glutSub")}
        rightSlot={
          <button
            type="button"
            onClick={fetchAnomalies}
            aria-label={t("reAnalyzeBtn")}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-extrabold hover:bg-[#d8ecdc]"
          >
            <RefreshCw className="w-4 h-4" />
            <span className="hidden sm:inline">{t("reAnalyzeBtn")}</span>
          </button>
        }
      />

      <Card className="p-4 flex flex-wrap items-center gap-3">
        <select
          value={cropId}
          onChange={(e) => setCropId(e.target.value)}
          className="min-h-[48px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm bg-white dark:bg-slate-800"
        >
          <option value="">{t("allCropsOption")}</option>
          {crops.map((c) => (
            <option key={c.id} value={c.id}>
              {localizeCropName(c, language)}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={warningsOnly}
            onChange={(e) => setWarningsOnly(e.target.checked)}
            className="w-4 h-4 rounded text-[#238653]"
          />
          {t("glutAlerts")}
        </label>
      </Card>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchAnomalies} />
      ) : (
        <div className="space-y-3">
          {(data?.anomalies || []).map((item, idx) => (
            <Card
              key={idx}
              className={`p-4 sm:p-5 space-y-3 ${
                item.is_oversupply_warning ? "border-red-300 bg-red-50/30" : ""
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold uppercase text-[#238653]">
                    {localizeCropName(item.crop_name, language)}
                  </span>
                  <h3 className="text-base font-extrabold text-[#1D2B24] dark:text-white">
                    {localizeMandiName(item.mandi_name, language)} ({localizeDistrict(item.district, language)})
                  </h3>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold self-start ${
                    item.is_oversupply_warning
                      ? "bg-red-100 text-red-800"
                      : "bg-[#E8F3EA] text-[#174D35]"
                  }`}
                >
                  {item.is_oversupply_warning ? (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  {item.is_oversupply_warning
                    ? t("glutAlerts")
                    : language === "ta"
                    ? "சீரான நிலை"
                    : "Normal"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                  <span className="text-slate-500 block">
                    {language === "ta" ? "முந்தைய விலை" : "Recent Avg"}
                  </span>
                  <span className="font-extrabold text-sm">
                    {formatPerKg(item.hist_avg_price, language)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                  <span className="text-slate-500 block">
                    {language === "ta" ? "இன்றைய விலை" : "Latest Price"}
                  </span>
                  <span className="font-extrabold text-sm">
                    {formatPerKg(item.latest_price, language)}
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
