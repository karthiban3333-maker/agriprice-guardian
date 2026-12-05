import React, { useEffect, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import { Search, Send, CheckCircle2, MapPin } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getT } from "../../utils/i18n";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState, EmptyState } from "../../components/UI";

export default function DealerStockSearchPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const t = getT(user?.preferred_language || "ta");

  const [cropFilter, setCropFilter] = useState("");
  const [radiusKm, setRadiusKm] = useState(100);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sendingId, setSendingId] = useState(null);

  const loadStocks = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/dealer/stock-search", {
        params: { crop: cropFilter.trim() || undefined, radius_km: Number(radiusKm) },
      });
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStocks();
  }, []);

  const expressInterest = async (stockId) => {
    setSendingId(stockId);
    try {
      await api.post("/api/dealer/interests", { farmer_stock_id: stockId });
      showToast("Interest sent! Farmer's phone number unlocks once accepted.");
      loadStocks();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    } finally {
      setSendingId(null);
    }
  };

  const centerLat = user?.latitude || 11.0168;
  const centerLng = user?.longitude || 76.9558;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#174D35]">{t.dealerStockSearch}</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Search farmers with ready harvest stock (English or Tamil crop names). Phone numbers remain hidden until the farmer accepts.
        </p>
      </div>

      <Card className="p-4">
        <form onSubmit={loadStocks} className="grid sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Crop (EN / தமிழ்)</label>
            <input
              type="text"
              value={cropFilter}
              onChange={(e) => setCropFilter(e.target.value)}
              placeholder="e.g., Tomato or தக்காளி"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Radius (km)</label>
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {[25, 50, 100, 200, 350].map((r) => (
                <option key={r} value={r}>Within {r} km</option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#238653] text-white text-sm font-bold hover:bg-[#174D35] flex items-center justify-center gap-2"
          >
            <Search className="w-4 h-4" /> Search Farmers
          </button>
        </form>
      </Card>

      {loading ? (
        <SkeletonDashboard />
      ) : error ? (
        <ErrorState message={error} onRetry={loadStocks} />
      ) : !data?.stocks?.length ? (
        <EmptyState
          title="No farmers with matching ready stock"
          description="Try clearing the crop filter or increasing the search radius."
        />
      ) : (
        <>
          <Card className="overflow-hidden">
            <div className="h-[280px] w-full">
              <MapContainer center={[centerLat, centerLng]} zoom={9} className="h-full w-full z-0">
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {data.stocks.map((st) => (
                  <CircleMarker
                    key={st.stock_id}
                    center={[st.approx_lat, st.approx_lng]}
                    radius={9}
                    pathOptions={{ color: "#174D35", fillColor: "#238653", fillOpacity: 0.85 }}
                  >
                    <Popup>
                      <div className="text-xs space-y-1">
                        <p className="font-bold">{st.farmer_display_name}</p>
                        <p>{st.crop_name} • {st.quantity_kg} kg</p>
                        <p>{st.village || st.district} ({st.distance_km} km)</p>
                      </div>
                    </Popup>
                  </CircleMarker>
                ))}
              </MapContainer>
            </div>
          </Card>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.stocks.map((st) => (
              <Card key={st.stock_id} className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-base text-[#174D35]">
                      {st.crop_name} {st.crop_name_ta ? `(${st.crop_name_ta})` : ""}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {st.farmer_display_name} • {st.village ? `${st.village}, ` : ""}{st.district}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#E8F3EA] text-[#174D35] text-xs font-bold flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> {st.distance_km} km
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[#F6F8F5] text-xs space-y-1">
                  <p>
                    Ready Quantity: <strong>{st.quantity_kg} kg</strong> ({st.quantity_quintals} qtl)
                  </p>
                  <p>Ready Date: {formatDate(st.ready_date)}</p>
                  {st.expected_price_per_quintal && (
                    <p>Expected Price: <strong>{formatINR(st.expected_price_per_quintal)}/qtl</strong></p>
                  )}
                </div>

                {st.interest_status ? (
                  <div className="min-h-[42px] px-3 py-2 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-bold flex items-center justify-center gap-1.5 uppercase">
                    <CheckCircle2 className="w-4 h-4" /> Interest {st.interest_status}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={sendingId === st.stock_id}
                    onClick={() => expressInterest(st.stock_id)}
                    className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#238653] text-white text-sm font-bold hover:bg-[#174D35] flex items-center justify-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    <span>{sendingId === st.stock_id ? "Sending..." : "Express Interest"}</span>
                  </button>
                )}
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
