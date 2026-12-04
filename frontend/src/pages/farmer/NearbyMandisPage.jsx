import React, { useEffect, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import { Navigation, MapPin, AlertTriangle, CheckCircle2, Info, X, CloudRain } from "lucide-react";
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
  green: { stroke: "#174D35", fill: "#238653", badge: "bg-[#E8F3EA] text-[#174D35]" },
  yellow: { stroke: "#B45309", fill: "#E7A83E", badge: "bg-amber-50 text-amber-800" },
  red: { stroke: "#991B1B", fill: "#DC2626", badge: "bg-red-50 text-red-700" },
  grey: { stroke: "#475569", fill: "#94A3B8", badge: "bg-slate-100 text-slate-600" },
};

export default function NearbyMandisPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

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
        showToast("Updated location from browser GPS.");
      },
      () => {
        showToast("Location permission denied. Using manual district location.", "info");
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#174D35]">Nearby Mandi Discovery</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Straight-line Haversine distance &amp; net-return market markers (no fabricated live road traffic).
          </p>
        </div>
        <button
          onClick={handleUseBrowserGPS}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-semibold hover:bg-[#d8ecdc]"
        >
          <Navigation className="w-4 h-4" /> Use Browser GPS
        </button>
      </div>

      {/* Filters */}
      <Card className="p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">District / Location</label>
          <select
            value={district}
            onChange={(e) => handleDistrictChange(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            {Object.keys(DISTRICT_COORDS).map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Crop Filter</label>
          <select
            value={selectedCrop}
            onChange={(e) => setSelectedCrop(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            {crops.map((c) => (
              <option key={c.id} value={c.id}>{c.name} ({c.variety})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Max Distance: {maxDistance} km</label>
          <input
            type="range"
            min={25}
            max={300}
            step={25}
            value={maxDistance}
            onChange={(e) => setMaxDistance(Number(e.target.value))}
            className="w-full accent-[#238653] mt-2"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Selling Quantity (Quintals)</label>
          <input
            type="number"
            min={1}
            max={10000}
            value={quantity}
            onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
      </Card>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 text-xs font-medium">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8F3EA] text-[#174D35]">
          <span className="w-2.5 h-2.5 rounded-full bg-[#238653]" /> Green: Best Est. Net Return
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800">
          <span className="w-2.5 h-2.5 rounded-full bg-[#E7A83E]" /> Yellow: Competitive
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 text-red-700">
          <span className="w-2.5 h-2.5 rounded-full bg-red-600" /> Red: Lower Net / Oversupply Risk
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-600">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> Grey: No Recent Data
        </span>
      </div>

      {/* Interactive Leaflet Map */}
      <Card className="p-2 overflow-hidden">
        <div className="h-[360px] w-full rounded-xl overflow-hidden">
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
                <div className="text-xs font-semibold">Selected Farmer Location ({district})</div>
              </Popup>
            </CircleMarker>

            {mandis.map((m) => {
              const style = MARKER_COLORS[m.marker_color] || MARKER_COLORS.grey;
              return (
                <CircleMarker
                  key={m.id}
                  center={[m.latitude, m.longitude]}
                  radius={m.is_best_net_return ? 11 : 8}
                  pathOptions={{ color: style.stroke, fillColor: style.fill, fillOpacity: 0.85 }}
                >
                  <Popup>
                    <div className="text-xs space-y-1 min-w-[180px]">
                      <p className="font-bold text-[#174D35]">{m.name}</p>
                      <p className="text-slate-600">{m.district} • {m.market_type}</p>
                      <p>Straight-line distance: <strong>{m.straight_line_distance_km} km</strong></p>
                      {m.modal_price ? (
                        <>
                          <p>Modal Price: <strong>{formatINR(m.modal_price)}/qtl</strong></p>
                          <p>Est. Net Return: <strong>{formatINR(m.estimated_net_per_quintal)}/qtl</strong></p>
                        </>
                      ) : (
                        <p className="text-slate-500">No recent price data</p>
                      )}
                      <p className="text-[11px] text-sky-800">
                        Weather Risk: <strong>{m.weather_available ? m.weather_risk : "Weather data unavailable"}</strong>
                      </p>
                      <button
                        onClick={() => openMandiDetail(m.id)}
                        className="mt-1 text-[#238653] font-semibold underline"
                      >
                        View Market Details
                      </button>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>
        </div>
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
                      <h3 className="font-bold text-base text-[#1D2B24]">{m.name}</h3>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${style.badge}`}>
                        {m.marker_label}
                      </span>
                      <span
                        title={m.weather_summary || "Weather status"}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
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
                        {m.weather_available ? `Weather: ${m.weather_risk}` : "Weather unavailable"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {m.district}, {m.state} • {m.market_type} • Est. {m.straight_line_distance_km} km (straight-line)
                    </p>
                  </div>
                </div>

                {m.modal_price ? (
                  <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-[#F6F8F5]">
                      <span className="text-slate-500 block">Modal Price</span>
                      <span className="font-bold text-sm text-[#1D2B24]">{formatINR(m.modal_price)}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F6F8F5]">
                      <span className="text-slate-500 block">Est. Transport</span>
                      <span className="font-semibold text-sm text-slate-700">{formatINR(m.estimated_transport_per_quintal)}/qtl</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#E8F3EA]">
                      <span className="text-[#174D35] block">Est. Net ({quantity} qtl)</span>
                      <span className="font-bold text-sm text-[#174D35]">{formatINR(m.estimated_total_net_return)}</span>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-slate-500">No verified price record for this crop yet.</p>
                )}

                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    {m.price_date ? `${formatDate(m.price_date)} • ${m.source}` : "Awaiting data"}
                  </span>
                  <button
                    onClick={() => openMandiDetail(m.id)}
                    className="text-[#238653] font-semibold hover:underline"
                  >
                    Details →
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
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#174D35]">{detailMandi.mandi.name}</h3>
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
                <div key={p.crop_id} className="p-3 rounded-xl bg-[#F6F8F5] flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-[#1D2B24]">{p.crop_name} ({p.variety})</p>
                    <p className="text-slate-500">{formatDate(p.price_date)} • {p.source}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-sm text-[#174D35]">{formatINR(p.modal_price)}/qtl</p>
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
