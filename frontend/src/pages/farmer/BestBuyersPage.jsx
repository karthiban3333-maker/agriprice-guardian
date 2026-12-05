import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import { Store, PackagePlus, Send, PhoneCall, MessageCircle, Clock, Award } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getT } from "../../utils/i18n";
import { formatINR, getErrorMessage } from "../../utils/format";
import { Card, SkeletonDashboard, ErrorState, EmptyState } from "../../components/UI";
import SaveAccountModal from "../../components/SaveAccountModal";

export default function BestBuyersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const lang = user?.preferred_language || "ta";
  const t = getT(lang);

  const [stocks, setStocks] = useState([]);
  const [selectedStockId, setSelectedStockId] = useState(searchParams.get("stock_id") || "");
  const [matchData, setMatchData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sendingBidId, setSendingBidId] = useState(null);
  const [showSaveModal, setShowSaveModal] = useState(false);

  const loadStocks = async () => {
    setLoading(true);
    setError("");
    try {
      const sRes = await api.get("/api/stock");
      const list = sRes.data || [];
      setStocks(list);
      const fromUrl = searchParams.get("stock_id");
      const targetId = fromUrl && list.some((s) => s.id === fromUrl) ? fromUrl : list[0]?.id || "";
      setSelectedStockId(targetId);
      if (!targetId) setLoading(false);
    } catch (err) {
      setError(getErrorMessage(err));
      setLoading(false);
    }
  };

  const loadMatches = async (stockId) => {
    if (!stockId) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/matching/best-buyers", { params: { stock_id: stockId } });
      setMatchData(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStocks();
  }, []);

  useEffect(() => {
    if (selectedStockId) loadMatches(selectedStockId);
  }, [selectedStockId]);

  const handleInterest = async (bidId) => {
    if (user?.is_guest) {
      setShowSaveModal(true);
      return;
    }
    setSendingBidId(bidId);
    try {
      await api.post("/api/farmer/interests", {
        farmer_stock_id: selectedStockId,
        bid_id: bidId,
      });
      showToast(lang === "ta" ? "விருப்பம் அனுப்பப்பட்டது!" : "Interest sent to dealer! Phone unlocks when accepted.");
      loadMatches(selectedStockId);
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    } finally {
      setSendingBidId(null);
    }
  };

  if (loading && stocks.length === 0) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={() => loadMatches(selectedStockId)} />;

  // No public social feed of dealer posts before farmer enters stock
  if (stocks.length === 0) {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-bold text-[#174D35]">{t.bestBuyers}</h2>
          <p className="text-xs text-slate-600 mt-0.5">{t.noSocialFeedNotice}</p>
        </div>
        <EmptyState
          title={lang === "ta" ? "முதலில் உங்கள் சரக்கை உள்ளிடவும்" : "Enter Your Harvest Stock First"}
          description={t.noSocialFeedNotice}
          action={
            <Link
              to="/farmer/stock"
              className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-[#238653] text-white font-bold text-sm hover:bg-[#174D35]"
            >
              <PackagePlus className="w-4 h-4" />
              <span>{t.myStock}</span>
            </Link>
          }
        />
      </div>
    );
  }

  const buyers = matchData?.buyers || [];
  const fLat = user?.latitude || 11.0168;
  const fLng = user?.longitude || 76.9558;

  return (
    <div className="space-y-6">
      <SaveAccountModal open={showSaveModal} onClose={() => setShowSaveModal(false)} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#174D35]">{t.bestBuyers}</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Ranked strictly by Net Return = (Offer × Qty) − Transport − Spoilage. Phone numbers unlock only after mutual acceptance.
          </p>
        </div>

        <select
          value={selectedStockId}
          onChange={(e) => {
            setSelectedStockId(e.target.value);
            setSearchParams({ stock_id: e.target.value });
          }}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white font-semibold"
        >
          {stocks.map((s) => (
            <option key={s.id} value={s.id}>
              {s.crop_name} ({s.quantity_kg} kg / {s.quantity_quintals} qtl)
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <SkeletonDashboard />
      ) : buyers.length === 0 ? (
        <EmptyState
          title="No matching active dealer bids for this quantity right now"
          description="Approved mandi dealer bids matching your crop and quantity range will appear here automatically."
        />
      ) : (
        <>
          <Card className="overflow-hidden">
            <div className="h-[260px] w-full">
              <MapContainer center={[fLat, fLng]} zoom={9} className="h-full w-full z-0">
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <CircleMarker center={[fLat, fLng]} radius={9} pathOptions={{ color: "#174D35", fillColor: "#E7A83E", fillOpacity: 0.9 }}>
                  <Popup>Your Farm Location ({user?.district})</Popup>
                </CircleMarker>
                {buyers.map((b, idx) => (
                  <CircleMarker
                    key={b.bid_id}
                    center={[b.mandi_latitude, b.mandi_longitude]}
                    radius={idx === 0 ? 11 : 8}
                    pathOptions={{ color: "#174D35", fillColor: idx === 0 ? "#238653" : "#0ea5e9", fillOpacity: 0.85 }}
                  >
                    <Popup>
                      <div className="text-xs space-y-1">
                        <p className="font-bold">{b.business_name}</p>
                        <p>{b.mandi_name} ({b.distance_km} km)</p>
                        <p className="font-bold text-[#174D35]">Net: {formatINR(b.estimated_net_return)}</p>
                      </div>
                    </Popup>
                  </CircleMarker>
                ))}
              </MapContainer>
            </div>
          </Card>

          <div className="space-y-4">
            {buyers.map((b, idx) => {
              const cleanWa = (b.dealer_phone || "").replace(/\D/g, "");
              const diff = b.vs_market_per_quintal;
              const diffLabel =
                diff === null || diff === undefined
                  ? "Verified reference unavailable"
                  : diff > 0
                  ? `₹${Math.abs(diff)} above market`
                  : diff < 0
                  ? `₹${Math.abs(diff)} below market`
                  : "At market price";

              return (
                <Card
                  key={b.bid_id}
                  className={`p-5 ${idx === 0 ? "border-2 border-[#238653] bg-[#E8F3EA]/30" : ""}`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {idx === 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#174D35] text-white text-[10px] font-bold">
                            <Award className="w-3 h-3 text-[#E7A83E]" /> #1 Best Net Return
                          </span>
                        )}
                        {b.is_demo && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            {t.demoBadge}
                          </span>
                        )}
                        <span className="text-xs text-slate-500 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> posted {b.posted_hours_ago} hours ago
                        </span>
                      </div>

                      <h3 className="text-lg font-bold text-[#1D2B24] flex items-center gap-2">
                        <Store className="w-4 h-4 text-[#238653]" />
                        {b.business_name}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {b.mandi_name} ({b.mandi_district}) • <strong>{b.distance_km} km</strong> away
                      </p>

                      <div className="flex flex-wrap gap-3 text-xs pt-1">
                        <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold">
                          Offer: {formatINR(b.price_per_quintal)}/qtl (₹{b.price_per_kg}/kg)
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-lg font-semibold ${
                            diff > 0 ? "bg-[#E8F3EA] text-[#174D35]" : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {diffLabel}
                          {b.reference_modal_price ? ` (Ref: ${formatINR(b.reference_modal_price)})` : ""}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500">
                        Gross {formatINR(b.gross_total)} − Transport {formatINR(b.transport_total)} − Spoilage {formatINR(b.spoilage_total)}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 shrink-0">
                      <div className="text-left lg:text-right">
                        <span className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold">
                          Estimated Net Return
                        </span>
                        <p className="text-2xl font-extrabold text-[#174D35]">
                          {formatINR(b.estimated_net_return)}
                        </p>
                        <span className="text-xs text-[#238653] font-semibold">
                          {formatINR(b.net_per_quintal)}/qtl net
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {!b.interest_status ? (
                          <button
                            type="button"
                            disabled={sendingBidId === b.bid_id}
                            onClick={() => handleInterest(b.bid_id)}
                            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#238653] text-white text-sm font-bold hover:bg-[#174D35] flex items-center gap-2"
                          >
                            <Send className="w-4 h-4" />
                            <span>{sendingBidId === b.bid_id ? "Sending..." : "Interested • விருப்பம்"}</span>
                          </button>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold uppercase flex items-center ${
                                b.interest_status === "accepted"
                                  ? "bg-[#E8F3EA] text-[#174D35]"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              Status: {b.interest_status}
                            </span>

                            {b.interest_status === "accepted" && b.dealer_phone && (
                              <>
                                <a
                                  href={`tel:${b.dealer_phone}`}
                                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#174D35] text-white text-xs font-bold flex items-center gap-1.5"
                                >
                                  <PhoneCall className="w-4 h-4" /> {b.dealer_phone}
                                </a>
                                <a
                                  href={`https://wa.me/${cleanWa}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#25D366] text-white text-xs font-bold flex items-center gap-1.5"
                                >
                                  <MessageCircle className="w-4 h-4" /> WhatsApp
                                </a>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
