import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  MapPin,
  Sprout,
  BellRing,
  TrendingUp,
  ArrowRight,
  Bell,
  Award,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { getT } from "../../utils/i18n";
import { formatINR, formatDate, getErrorMessage } from "../../utils/format";
import { Card, StatCard, SkeletonDashboard, ErrorState, DataSourceBanner } from "../../components/UI";
import TiltCard from "../../components/TiltCard";
import { StaggerGrid, StaggerItem, AnimatedNumber } from "../../components/MotionPrimitives";
import FairPriceMeter from "../../components/FairPriceMeter";

export default function FarmerOverviewPage() {
  const { user } = useAuth();
  const t = getT(user?.preferred_language);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchOverview = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/farmer/overview");
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  if (loading) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={fetchOverview} />;
  if (!data) return null;

  const best = data.best_net_return_market;

  return (
    <div className="space-y-6">
      <DataSourceBanner text={t.demoNotice} />

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title={t.selectedCrops}
          value={data.selected_crops.length}
          subtitle={data.selected_crops.map((c) => c.name).join(", ") || "Add crops to track"}
          icon={Sprout}
          accent="green"
        />
        <TiltCard>
          <StatCard
            title={t.bestNetMarket}
            value={
              best ? (
                <span>
                  <AnimatedNumber value={best.net_per_quintal} formatter={formatINR} />
                  /qtl
                </span>
              ) : (
                "—"
              )
            }
            subtitle={best ? `${best.mandi_name} (${best.crop_name})` : "No market match yet"}
            icon={Award}
            accent="forest"
          />
        </TiltCard>
        <StatCard
          title={t.nearbyCount}
          value={data.nearby_mandis_count}
          subtitle={`Within 120 km of ${data.farmer.district}`}
          icon={MapPin}
          accent="amber"
        />
        <StatCard
          title={t.activeAlerts}
          value={data.active_alerts_count}
          subtitle={`${data.unread_notifications_count} unread notifications`}
          icon={BellRing}
          accent="green"
        />
      </div>

      {/* Market Opportunity Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-[#174D35]">{t.latestPrices}</h2>
          <Link to="/farmer/compare" className="text-xs font-semibold text-[#238653] hover:underline flex items-center gap-1">
            Compare Mandis <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        {data.opportunity_cards.length === 0 ? (
          <Card className="p-6 text-sm text-slate-500 flex items-center justify-between">
            <span>No crops selected yet. Select your crops to see top net-return market opportunities.</span>
            <Link to="/farmer/crops" className="px-4 py-2 rounded-xl bg-[#238653] text-white text-xs font-semibold">
              Manage My Crops
            </Link>
          </Card>
        ) : (
          <StaggerGrid className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.opportunity_cards.map((opp, idx) => (
              <StaggerItem key={idx}>
                <TiltCard className="h-full">
                  <Card className="p-5 h-full">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-semibold text-[#238653] uppercase">
                          {opp.crop_name} {opp.crop_name_ta ? `(${opp.crop_name_ta})` : ""}
                        </span>
                        <h3 className="text-sm font-bold mt-0.5">{opp.best_mandi}</h3>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#E8F3EA] text-[#174D35]">
                        {opp.distance_km} km
                      </span>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                      <div className="p-2.5 rounded-xl bg-[#F6F8F5] dark:bg-slate-800/70">
                        <span className="text-slate-500 dark:text-slate-400 block">Modal Price</span>
                        <span className="text-base font-bold">
                          <AnimatedNumber value={opp.modal_price} formatter={formatINR} />/qtl
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#E8F3EA] dark:bg-emerald-900/40">
                        <span className="text-[#174D35] dark:text-emerald-200 block">Est. Net Return</span>
                        <span className="text-base font-bold text-[#174D35] dark:text-emerald-200">
                          <AnimatedNumber value={opp.net_per_quintal} formatter={formatINR} />/qtl
                        </span>
                      </div>
                    </div>
                    <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
                      Total est. net:{" "}
                      <strong>{formatINR(opp.estimated_net_return)}</strong> • {formatDate(opp.price_date)}
                    </p>
                  </Card>
                </TiltCard>
              </StaggerItem>
            ))}
          </StaggerGrid>
        )}
      </div>

      {/* Fair Price Meter for primary selected crop */}
      {(data.selected_crops[0]?.crop_id || best?.crop_id) && (
        <FairPriceMeter cropId={data.selected_crops[0]?.crop_id || best?.crop_id} />
      )}

      {/* Chart & Map */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#174D35]">
                Historical Price Trend {data.chart_crop_name ? `— ${data.chart_crop_name}` : ""}
              </h3>
              <p className="text-xs text-slate-500">Last 21 days verified modal price (INR/quintal)</p>
            </div>
            <Link to="/farmer/predictions" className="text-xs font-semibold text-[#238653] flex items-center gap-1 hover:underline">
              <TrendingUp className="w-3.5 h-3.5" /> AI Forecast
            </Link>
          </div>
          <div className="h-64 w-full">
            {data.historical_chart.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.historical_chart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                  <YAxis tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
                  <Tooltip formatter={(val) => [`₹${val}/qtl`, "Modal Price"]} />
                  <Area type="monotone" dataKey="modal_price" stroke="#238653" fill="#E8F3EA" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No chart records available.
              </div>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#174D35]">Nearby Mandi Map</h3>
              <p className="text-xs text-slate-500">Straight-line distance around {data.farmer.district}</p>
            </div>
            <Link to="/farmer/nearby-mandis" className="text-xs font-semibold text-[#238653] hover:underline">
              Full Map Explorer
            </Link>
          </div>
          <div className="h-64 w-full rounded-xl overflow-hidden border border-slate-200">
            <MapContainer
              center={[data.farmer.latitude, data.farmer.longitude]}
              zoom={9}
              style={{ height: "100%", width: "100%" }}
            >
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <CircleMarker
                center={[data.farmer.latitude, data.farmer.longitude]}
                radius={8}
                pathOptions={{ color: "#174D35", fillColor: "#E7A83E", fillOpacity: 0.9 }}
              >
                <Popup>Your Location ({data.farmer.village || data.farmer.district})</Popup>
              </CircleMarker>
              {data.nearby_map_markers.map((m) => (
                <CircleMarker
                  key={m.id}
                  center={[m.latitude, m.longitude]}
                  radius={m.is_best ? 9 : 7}
                  pathOptions={{
                    color: m.is_best ? "#174D35" : "#238653",
                    fillColor: m.is_best ? "#238653" : "#E7A83E",
                    fillOpacity: 0.85,
                  }}
                >
                  <Popup>
                    <div className="text-xs">
                      <p className="font-bold">{m.name}</p>
                      <p>{m.distance_km} km away</p>
                      {m.modal_price && <p>Latest Modal: {formatINR(m.modal_price)}/qtl</p>}
                    </div>
                  </Popup>
                </CircleMarker>
              ))}
            </MapContainer>
          </div>
        </Card>
      </div>

      {/* Recent Notifications */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[#174D35] flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#238653]" /> Recent Notifications
          </h3>
          <Link to="/farmer/notifications" className="text-xs font-semibold text-[#238653] hover:underline">
            View All
          </Link>
        </div>
        {data.recent_notifications.length === 0 ? (
          <p className="text-xs text-slate-500">No notifications triggered yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.recent_notifications.map((n) => (
              <div key={n.id} className="py-3 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#1D2B24]">{n.title}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                    n.status === "unread" ? "bg-[#E7A83E]/20 text-amber-900" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {n.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
