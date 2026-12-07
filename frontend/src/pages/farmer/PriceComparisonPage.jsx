import React, { Suspense, lazy, useEffect, useState } from "react";
import { Award, TrendingUp, TrendingDown } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { usePreferences } from "../../context/PreferencesContext";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { formatPerKg, localizeCropName, localizeMandiName } from "../../utils/i18n";
import { Card, SkeletonDashboard, ErrorState } from "../../components/UI";
import FarmerSubpageHeader from "../../components/FarmerSubpageHeader";

const PriceComparison3DChart = lazy(() => import("../../components/PriceComparison3DChart"));

export default function PriceComparisonPage() {
  const { user } = useAuth();
  const { language, t } = usePreferences();
  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [cropId, setCropId] = useState("");
  const [selectedMandis, setSelectedMandis] = useState([]);
  const [quantity, setQuantity] = useState(20);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [show3D, setShow3D] = useState(false);

  useEffect(() => {
    Promise.all([api.get("/api/crops"), api.get("/api/mandis")]).then(([cRes, mRes]) => {
      setCrops(cRes.data);
      setMandis(mRes.data);
      if (cRes.data.length > 0) setCropId(cRes.data[0].id);
      setSelectedMandis(mRes.data.slice(0, 6).map((m) => m.id));
    });
  }, []);

  const runComparison = async () => {
    if (!cropId) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/prices/compare", {
        params: {
          crop_id: cropId,
          mandi_ids: selectedMandis.length > 0 ? selectedMandis.join(",") : undefined,
          quantity,
          farmer_lat: user?.latitude || 11.0168,
          farmer_lng: user?.longitude || 76.9558,
        },
      });
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (cropId) runComparison();
  }, [cropId, quantity, selectedMandis.length]);

  const toggleMandi = (id) => {
    setSelectedMandis((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      <FarmerSubpageHeader title={t("compareMarkets")} subtitle={t("compareSub")} />

      <Card className="p-4 space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">{t("chooseCropLabel")}</label>
            <select
              value={cropId}
              onChange={(e) => setCropId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white dark:bg-slate-800 dark:border-slate-700"
            >
              {crops.map((c) => (
                <option key={c.id} value={c.id}>{localizeCropName(c, language)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">{t("quantityKgLabel")}</label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, Number(q) - 1))}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-xs"
              >
                -100 {t("kgUnit")}
              </button>
              <span className="flex-1 text-center font-extrabold text-sm">
                {quantity * 100} {t("kgUnit")}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Number(q) + 1)}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#E8F3EA] text-[#174D35] font-bold text-xs"
              >
                +100 {t("kgUnit")}
              </button>
            </div>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-600 mb-2">Tap Markets to Include:</p>
          <div className="flex flex-wrap gap-2">
            {mandis.map((m) => {
              const active = selectedMandis.includes(m.id);
              return (
                <button
                  key={m.id}
                  onClick={() => toggleMandi(m.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${active
                    ? "bg-[#174D35] text-white border-[#174D35]"
                    : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                    }`}
                >
                  {m.name}
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {loading ? (
        <SkeletonDashboard />
      ) : error ? (
        <ErrorState message={error} onRetry={runComparison} />
      ) : data && data.markets.length > 0 ? (
        <>
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-bold text-[#174D35] dark:text-emerald-300">
                Gross Value vs. Estimated Take-Home Net ({quantity} Quintals)
              </h3>
              <button
                type="button"
                onClick={() => setShow3D((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-bold hover:bg-[#d5ebd9]"
              >
                {show3D ? "2D Chart (Default)" : "3D View"}
              </button>
            </div>
            {show3D ? (
              <Suspense fallback={<div className="h-64 rounded-2xl bg-slate-100 animate-pulse" />}>
                <PriceComparison3DChart markets={data.markets} />
              </Suspense>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.markets}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="mandi_name" tick={{ fontSize: 10 }} interval={0} angle={-12} textAnchor="end" height={55} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(val) => formatINR(val)} />
                    <Legend />
                    <Bar dataKey="gross_selling_value" name="Gross Selling Value" fill="#E7A83E" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="estimated_net_return" name="Est. Net Profit" fill="#238653" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#F6F8F5] dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Mandi</th>
                    <th className="px-4 py-3">Modal Price</th>
                    <th className="px-4 py-3">Recent Change</th>
                    <th className="px-4 py-3">Distance</th>
                    <th className="px-4 py-3">Est. Expenses</th>
                    <th className="px-4 py-3">Est. Net Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.markets.map((m) => (
                    <tr key={m.mandi_id} className={m.is_best_net_return ? "bg-[#E8F3EA]/50 dark:bg-emerald-950/30" : ""}>
                      <td className="px-4 py-3 font-bold">
                        {m.is_best_net_return ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#238653] text-white text-xs">
                            <Award className="w-3.5 h-3.5" /> #1 Best
                          </span>
                        ) : (
                          `#${m.rank_by_net_return}`
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold">{localizeMandiName(m.mandi_name, language)}</p>
                        <p className="text-xs text-slate-500">{formatDate(m.price_date, language)}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        {formatPerKg(m.modal_price, language)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 font-medium ${m.price_change >= 0 ? "text-[#238653]" : "text-red-600"}`}>
                          {m.price_change >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                          {m.price_change >= 0 ? "+" : ""}{formatINR(m.price_change)} ({m.price_change_percent}%)
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{t("kmAway", { km: m.straight_line_distance_km })}</td>
                      <td className="px-4 py-3 text-slate-600">{formatINR(m.estimated_expenses)}</td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-base text-[#174D35] dark:text-emerald-300">{formatINR(m.estimated_net_return)}</p>
                        <p className="text-[11px] text-slate-500">{formatPerKg(m.net_return_per_quintal, language)}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      ) : (
        <Card className="p-8 text-center text-sm text-slate-500">Select at least one mandi to compare prices.</Card>
      )}
    </div>
  );
}
