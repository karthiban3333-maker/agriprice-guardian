import React, { useEffect, useState } from "react";
import { Calculator, Info } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getT } from "../../utils/i18n";
import { formatINR, getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState } from "../../components/UI";

export default function ProfitCalculatorPage() {
  const { user } = useAuth();
  useToast();
  const t = getT(user?.preferred_language);

  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [cropId, setCropId] = useState("");
  const [mandiId, setMandiId] = useState("");
  const [quantity, setQuantity] = useState(25);
  const [modalPriceOverride, setModalPriceOverride] = useState("");
  const [transportCost, setTransportCost] = useState(65);
  const [otherCost, setOtherCost] = useState(25);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.get("/api/crops"), api.get("/api/mandis")])
      .then(([cRes, mRes]) => {
        setCrops(cRes.data);
        setMandis(mRes.data);
        if (cRes.data.length > 0) setCropId(cRes.data[0].id);
        if (mRes.data.length > 0) setMandiId(mRes.data[0].id);
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const handleCalculate = async (e) => {
    if (e) e.preventDefault();
    if (!cropId || !mandiId) return;
    setCalculating(true);
    setError("");
    try {
      const res = await api.post("/api/profit/calculate", {
        crop_id: cropId,
        mandi_id: mandiId,
        quantity_quintals: Number(quantity),
        modal_price_override: modalPriceOverride !== "" ? Number(modalPriceOverride) : null,
        transport_cost_per_quintal: Number(transportCost),
        other_cost_per_quintal: Number(otherCost),
        farmer_lat: user?.latitude || 11.0168,
        farmer_lng: user?.longitude || 76.9558,
      });
      setResult(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setCalculating(false);
    }
  };

  useEffect(() => {
    if (cropId && mandiId) {
      handleCalculate();
    }
  }, [cropId, mandiId]);

  if (loading) return <SkeletonDashboard />;
  if (error && !result) return <ErrorState message={error} onRetry={handleCalculate} />;

  const primary = result?.primary_calculation;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#174D35]">{t.profitCalculator}</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Formula: Net Return = Quantity × (Modal Price − Transportation Cost − Other Expenses)
        </p>
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        <Card className="p-6 lg:col-span-2">
          <form onSubmit={handleCalculate} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Crop</label>
              <select
                value={cropId}
                onChange={(e) => {
                  setCropId(e.target.value);
                  setModalPriceOverride("");
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {crops.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.variety})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Selected Mandi</label>
              <select
                value={mandiId}
                onChange={(e) => {
                  setMandiId(e.target.value);
                  setModalPriceOverride("");
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {mandis.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} ({m.district})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity (Quintals)</label>
              <input
                type="number"
                min={1}
                step="0.5"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Modal Price Override (₹/qtl) — Leave blank to use latest verified price
              </label>
              <input
                type="number"
                min={0}
                value={modalPriceOverride}
                onChange={(e) => setModalPriceOverride(e.target.value)}
                placeholder={primary ? `Latest: ₹${primary.modal_price}` : "Auto from DB"}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Transport (₹/qtl)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={transportCost}
                  onChange={(e) => setTransportCost(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Other Costs (₹/qtl)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={otherCost}
                  onChange={(e) => setOtherCost(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={calculating}
              className="w-full py-3 rounded-xl bg-[#238653] text-white font-semibold text-sm hover:bg-[#174D35] flex items-center justify-center gap-2"
            >
              <Calculator className="w-4 h-4" />
              <span>{t.calculateProfit}</span>
            </button>
          </form>
        </Card>

        <div className="lg:col-span-3 space-y-4">
          {primary && (
            <Card className="p-6 border-[#238653]/30">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800">
                    ESTIMATE ONLY
                  </span>
                  <h3 className="text-lg font-bold text-[#174D35] mt-2">{primary.mandi_name}</h3>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-500 block">Modal Price Used</span>
                  <span className="text-lg font-bold text-[#1D2B24]">{formatINR(primary.modal_price)}/qtl</span>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-[#F6F8F5]">
                  <p className="text-xs text-slate-500">{t.grossValue}</p>
                  <p className="text-xl font-bold text-[#1D2B24] mt-1">{formatINR(primary.gross_selling_value)}</p>
                </div>
                <div className="p-4 rounded-xl bg-[#E8F3EA]">
                  <p className="text-xs text-[#174D35] font-semibold">{t.netReturn}</p>
                  <p className="text-2xl font-extrabold text-[#174D35] mt-1">{formatINR(primary.estimated_net_return)}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F6F8F5]">
                  <p className="text-xs text-slate-500">{t.transportCost}</p>
                  <p className="text-base font-bold text-red-700 mt-0.5">− {formatINR(primary.transportation_expense)}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F6F8F5]">
                  <p className="text-xs text-slate-500">{t.otherExpenses}</p>
                  <p className="text-base font-bold text-red-700 mt-0.5">− {formatINR(primary.other_expenses)}</p>
                </div>
              </div>

              <div className="mt-4 p-3 rounded-xl bg-slate-50 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">{t.netPerQuintal}</span>
                <span className="text-base font-bold text-[#174D35]">{formatINR(primary.net_return_per_quintal)}/qtl</span>
              </div>

              <p className="mt-3 text-[11px] text-slate-500 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0" /> {result.disclaimer}
              </p>
            </Card>
          )}

          {result?.ranked_markets?.length > 0 && (
            <Card className="p-5">
              <h3 className="text-sm font-bold text-[#174D35] mb-3">
                All Markets Comparison (Estimated Net Return for {quantity} Quintals)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F8F5] text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2">Mandi</th>
                      <th className="px-3 py-2">Modal</th>
                      <th className="px-3 py-2">Est. Expenses</th>
                      <th className="px-3 py-2">Net / qtl</th>
                      <th className="px-3 py-2">Est. Net Return</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.ranked_markets.map((m, idx) => (
                      <tr key={m.mandi_id} className={idx === 0 ? "bg-[#E8F3EA]/50 font-semibold" : ""}>
                        <td className="px-3 py-2.5">{m.mandi_name} ({m.straight_line_distance_km} km)</td>
                        <td className="px-3 py-2.5">{formatINR(m.modal_price)}</td>
                        <td className="px-3 py-2.5 text-slate-600">{formatINR(m.transportation_expense + m.other_expenses)}</td>
                        <td className="px-3 py-2.5">{formatINR(m.net_return_per_quintal)}</td>
                        <td className="px-3 py-2.5 font-bold text-[#174D35]">{formatINR(m.estimated_net_return)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
