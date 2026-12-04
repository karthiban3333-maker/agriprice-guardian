import React, { useEffect, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import { Navigation, X, CloudRain, Award, MapPin } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { DISTRICT_COORDS, formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, LoadingState, ErrorState } from "../../components/UI";

function MapRecenter({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], 9);
  }, [lat, lng, map]);
  return null;
}

const MARKER_COLORS = {
  green: { stroke: "#174D35", fill: "#238653", badge: "bg-[#E8F3EA] text-[#174D35]", text: "Best Profit" },
  yellow: { stroke: "#B45309", fill: "#E7A83E", badge: "bg-amber-50 text-amber-800", text: "Good Price" },
  red: { stroke: "#991B1B", fill: "#DC2626", badge: "bg-red-50 text-red-700", text: "Low Net / Risk" },
  grey: { stroke: "#475569", fill: "#94A3B8", badge: "bg-slate-100 text-slate-600", text: "No Data" },
};

export default function NearbyMandisPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const lang = user?.preferred_language || "en";

  const [crops, setCrops] = useState([]);
  const [selectedCrop, setSelectedCrop] = useState("");
  const [district, setDistrict] = useState(user?.district || "Coimbatore");
  const [coords, setCoords] = useState({
    lat: user?.latitude || 11.0168,
    lng: user?.longitude || 76.9558,
  });
  const [maxDistance, setMaxDistance] = useState(150);
  const [quantity, setQuantity] = useState(10);
  const [mandis, setMandis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [detailMandi, setDetailMandi] = useState(null);

  useEffect(() => {
    api.get("/api/crops").then((res) => {
      setCrops(res.data);
      if (res.data.length > 0) setSelectedCrop(res.data[0].id);
    });
  }, []);

  const loadNearby = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/mandis/nearby", {
        params: {
          lat: coords.lat,
          lng: coords.lng,
          crop_id: selectedCrop || undefined,
          max_distance_km: maxDistance,
          quantity,
        },
      });
      setMandis(res.data.mandis || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedCrop || crops.length === 0) {
      loadNearby();
    }
  }, [selectedCrop, coords.lat, coords.lng, maxDistance, quantity]);

  const handleDistrictChange = (newDistrict) => {
    setDistrict(newDistrict);
    const c = DISTRICT_COORDS[newDistrict];
    if (c) setCoords({ lat: c.lat, lng: c.lng });
  };

  const handleUseBrowserGPS = () => {
    if (!navigator.geolocation) {
      showToast("Geolocation is not supported by your browser.", "error");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
        });
        showToast("Updated location from your phone/browser GPS.");
      },
      () => {
        showToast("Location permission declined. Showing markets near your selected district.", "info");
      }
    );
  };

  const openMandiDetail = async (id) => {
    try {
      const res = await api.get(`/api/mandis/${id}`);
      setDetailMandi(res.data);
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    }
  };

  const bestMandi = mandis.find((m) => m.is_best_net_return);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#174D35] dark:text-emerald-300">
            {lang === "ta" ? "அருகிலுள்ள சந்தைகள் (வரைபடம்)" : "Nearby Markets Map"}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Tap a crop below to see nearby mandis ranked by your estimated take-home profit after transport.
          </p>
        </div>
        <button
          onClick={handleUseBrowserGPS}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-bold hover:bg-[#d8ecdc]"
        >
          <Navigation className="w-4 h-4" /> Use My Current GPS
        </button>
      </div>

      {/* Step 1: Big Friendly Crop Selector Pills */}
      <Card className="p-4 space-y-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            1. Choose Your Crop
          </p>
          <div className="flex flex-wrap gap-2">
            {crops.map((c) => {
              const active = selectedCrop === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCrop(c.id)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                    active
                      ? "bg-[#174D35] text-white border-[#174D35] shadow-sm"
                      : "bg-white dark:bg-slate-800 text-[#1D2B24] dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-[#E8F3EA]"
                  }`}
                >
                  {lang === "ta" && c.name_ta ? `${c.name_ta} (${c.name})` : c.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Location, Distance & Quantity */}
        <div className="grid sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Your District
            </label>
            <select
              value={district}
              onChange={(e) => handleDistrictChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white dark:bg-slate-800 dark:border-slate-700"
            >
              {Object.keys(DISTRICT_COORDS).map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Distance Limit: <strong>{maxDistance} km</strong>
            </label>
            <input
              type="range"
              min={25}
              max={300}
              step={25}
              value={maxDistance}
              onChange={(e) => setMaxDistance(Number(e.target.value))}
              className="w-full accent-[#238653] mt-3"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Quantity to Sell (Quintals)
            </label>
            <input
              type="number"
              min={1}
              max={10000}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm dark:bg-slate-800 dark:border-slate-700"
            />
          </div>
        </div>
      </Card>

      {/* Instant Answer Highlight Banner */}
      {bestMandi && (
        <Card className="p-4 bg-[#E8F3EA]/70 dark:bg-emerald-950/30 border-[#238653]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-[#174D35] text-[#E7A83E] shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#238653]">
                Best Estimated Profit Nearby
              </span>
              <h3 className="text-base font-bold text-[#174D35] dark:text-emerald-200">
                {bestMandi.name} ({bestMandi.straight_line_distance_km} km away)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Modal Price: <strong>{formatINR(bestMandi.modal_price)}/qtl</strong> • Est. Net Return:{" "}
                <strong className="text-[#174D35] dark:text-emerald-300">
                  {formatINR(bestMandi.estimated_net_per_quintal)}/qtl
                </strong>{" "}
                ({formatINR(bestMandi.estimated_total_net_return)} total for {quantity} qtl)
              </p>
            </div>
          </div>
          <button
            onClick={() => openMandiDetail(bestMandi.id)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#174D35] text-white text-xs font-semibold hover:bg-[#238653] shrink-0"
          >
            View Prices
          </button>
        </Card>
      )}

      {/* Clear 2D Map Legend */}
      <div className="flex flex-wrap gap-2.5 text-xs font-medium">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8F3EA] text-[#174D35]">
          <span className="w-2.5 h-2.5 rounded-full bg-[#238653]" /> Best Profit
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800">
          <span className="w-2.5 h-2.5 rounded-full bg-[#E7A83E]" /> Good Price
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 text-red-700">
          <span className="w-2.5 h-2.5 rounded-full bg-red-600" /> Low Net / Oversupply Risk
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-600">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> No Recent Price
        </span>
      </div>

      {/* Clean 2D Leaflet OpenStreetMap */}
      <Card className="p-2 overflow-hidden">
        <div className="h-[340px] sm:h-[400px] w-full rounded-xl overflow-hidden">
          <MapContainer center={[coords.lat, coords.lng]} zoom={9} style={{ height: "100%", width: "100%" }}>
            <MapRecenter lat={coords.lat} lng={coords.lng} />
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <CircleMarker
              center={[coords.lat, coords.lng]}
              radius={9}
              pathOptions={{ color: "#1D2B24", fillColor: "#3B82F6", fillOpacity: 0.9 }}
            >
              <Popup>
                <div className="text-xs font-semibold">Your Location ({district})</div>
              </Popup>
            </CircleMarker>

            {mandis.map((m) => {
              const style = MARKER_COLORS[m.marker_color] || MARKER_COLORS.grey;
              return (
                <CircleMarker
                  key={m.id}
                  center={[m.latitude, m.longitude]}
                  radius={m.is_best_net_return ? 12 : 9}
                  pathOptions={{ color: style.stroke, fillColor: style.fill, fillOpacity: 0.88 }}
                >
                  <Popup>
                    <div className="text-xs space-y-1 min-w-[190px]">
                      <p className="font-bold text-[#174D35]">{m.name}</p>
                      <p className="text-slate-600">{m.district} • ~{m.straight_line_distance_km} km away</p>
                      {m.modal_price ? (
                        <>
                          <p>Modal Price: <strong>{formatINR(m.modal_price)}/qtl</strong></p>
                          <p>Est. Take-Home: <strong>{formatINR(m.estimated_net_per_quintal)}/qtl</strong></p>
                        </>
                      ) : (
                        <p className="text-slate-500">No recent price data</p>
                      )}
                      <p className="text-[11px] text-sky-800">
                        Weather: <strong>{m.weather_available ? m.weather_risk : "Unavailable"}</strong>
                      </p>
                      <button
                        onClick={() => openMandiDetail(m.id)}
                        className="mt-1 text-[#238653] font-semibold underline"
                      >
                        See All Crop Prices →
                      </button>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>
        </div>
        <p className="px-3 py-1.5 text-[11px] text-slate-500 flex items-center gap-1">
          <MapPin className="w-3.5 h-3.5" /> Distances shown are straight-line estimates (not live road traffic).
        </p>
      </Card>

      {/* Nearby Mandis List */}
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={loadNearby} />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {mandis.map((m) => {
            const style = MARKER_COLORS[m.marker_color] || MARKER_COLORS.grey;
            return (
              <Card key={m.id} className={`p-5 ${m.is_best_net_return ? "ring-2 ring-[#238653]" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-base">{m.name}</h3>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${style.badge}`}>
                        {style.text}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {m.district} • {m.market_type} • ~{m.straight_line_distance_km} km away
                    </p>
                  </div>
                  <span
                    title={m.weather_summary || "Weather status"}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                      !m.weather_available
                        ? "bg-slate-100 text-slate-500"
                        : m.weather_risk === "High"
                        ? "bg-red-50 text-red-700"
                        : m.weather_risk === "Medium"
                        ? "bg-amber-50 text-amber-800"
                        : "bg-sky-50 text-sky-800"
                    }`}
                  >
                    <CloudRain className="w-3 h-3" />
                    {m.weather_available ? `${m.weather_risk} Rain Risk` : "Weather N/A"}
                  </span>
                </div>

                {m.modal_price ? (
                  <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-[#F6F8F5] dark:bg-slate-800">
                      <span className="text-slate-500 block">Market Price</span>
                      <span className="font-bold text-sm">{formatINR(m.modal_price)}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F6F8F5] dark:bg-slate-800">
                      <span className="text-slate-500 block">Est. Transport</span>
                      <span className="font-semibold text-sm">{formatINR(m.estimated_transport_per_quintal)}/qtl</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#E8F3EA] dark:bg-emerald-900/40">
                      <span className="text-[#174D35] dark:text-emerald-200 block">Est. Net ({quantity} qtl)</span>
                      <span className="font-bold text-sm text-[#174D35] dark:text-emerald-200">
                        {formatINR(m.estimated_total_net_return)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-slate-500">No verified price record for this crop yet.</p>
                )}

                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    {m.price_date ? `${formatDate(m.price_date)} • ${m.source}` : "Awaiting data"}
                  </span>
                  <button
                    onClick={() => openMandiDetail(m.id)}
                    className="text-[#238653] font-bold hover:underline"
                  >
                    View Crop Prices →
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Mandi Detail Modal */}
      {detailMandi && (
        <div className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#174D35] dark:text-emerald-300">{detailMandi.mandi.name}</h3>
                <p className="text-xs text-slate-500">
                  {detailMandi.mandi.district}, {detailMandi.mandi.state} • {detailMandi.mandi.market_type}
                </p>
              </div>
              <button onClick={() => setDetailMandi(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4 space-y-2 max-h-72 overflow-y-auto">
              {detailMandi.latest_prices.map((p) => (
                <div key={p.crop_id} className="p-3 rounded-xl bg-[#F6F8F5] dark:bg-slate-800 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold">{p.crop_name} ({p.variety})</p>
                    <p className="text-slate-500">{formatDate(p.price_date)} • {p.source}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-sm text-[#174D35] dark:text-emerald-300">{formatINR(p.modal_price)}/qtl</p>
                    <p className="text-slate-500">Min {formatINR(p.min_price)} / Max {formatINR(p.max_price)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
