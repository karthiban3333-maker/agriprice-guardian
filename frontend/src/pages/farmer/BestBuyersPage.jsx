import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import { Store, PackagePlus, Send, PhoneCall, MessageCircle, Clock, Award } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { usePreferences } from "../../context/PreferencesContext";
import { formatINR, getErrorMessage } from "../../utils/format";
import { formatPerKg, localizeCropName, localizeMandiName, localizeStatus } from "../../utils/i18n";
import { Card, SkeletonDashboard, ErrorState, EmptyState } from "../../components/UI";
import SaveAccountModal from "../../components/SaveAccountModal";
import FarmerSubpageHeader from "../../components/FarmerSubpageHeader";
import GuestSignInPrompt from "../../components/GuestSignInPrompt";

export default function BestBuyersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { language, t } = usePreferences();
  const [searchParams, setSearchParams] = useSearchParams();

  const [stocks, setStocks] = useState([]);
  const [selectedStockId, setSelectedStockId] = useState(searchParams.get("stock_id") || "");
  const [matchData, setMatchData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sendingBidId, setSendingBidId] = useState(null);
  const [showSaveModal, setShowSaveModal] = useState(false);

  const loadStocks = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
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
      setError(getErrorMessage(err, language));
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
      setError(getErrorMessage(err, language));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStocks();
  }, [user?.id]);

  useEffect(() => {
    if (selectedStockId) loadMatches(selectedStockId);
  }, [selectedStockId]);

  const handleInterest = async (bidId) => {
    if (!user || user.is_guest) {
      setShowSaveModal(true);
      return;
    }
    setSendingBidId(bidId);
    try {
      await api.post("/api/farmer/interests", {
        farmer_stock_id: selectedStockId,
        bid_id: bidId,
      });
      showToast(t("sellSentToDealer"));
      loadMatches(selectedStockId);
    } catch (err) {
      showToast(getErrorMessage(err, language), "error");
    } finally {
      setSendingBidId(null);
    }
  };

  if (!user) {
    return (
      <div className="space-y-5">
        <FarmerSubpageHeader title={t("bestBuyers")} subtitle={t("noSocialFeedNotice")} />
        <GuestSignInPrompt />
      </div>
    );
  }

  if (loading && stocks.length === 0) return <SkeletonDashboard />;
  if (error) return <ErrorState message={error} onRetry={() => loadMatches(selectedStockId)} />;

  if (stocks.length === 0) {
    return (
      <div className="space-y-5">
        <FarmerSubpageHeader title={t("bestBuyers")} subtitle={t("noSocialFeedNotice")} />
        <EmptyState
          title={t("noSocialFeedNotice")}
          action={
            <Link
              to="/farmer/sell"
              className="inline-flex items-center gap-2 min-h-[52px] px-5 py-2.5 rounded-2xl bg-[#238653] text-white font-extrabold text-sm hover:bg-[#174D35]"
            >
              <PackagePlus className="w-4 h-4" />
              <span>{t("homeSellBigBtn")}</span>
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
    <div className="space-y-5">
      <SaveAccountModal open={showSaveModal} onClose={() => setShowSaveModal(false)} />

      <FarmerSubpageHeader title={t("bestBuyers")} subtitle={t("sellSentSub")} />

      <select
        value={selectedStockId}
        onChange={(e) => {
          setSelectedStockId(e.target.value);
          setSearchParams({ stock_id: e.target.value });
        }}
        className="w-full min-h-[52px] px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm bg-white dark:bg-slate-800 font-bold"
      >
        {stocks.map((s) => (
          <option key={s.id} value={s.id}>
            {localizeCropName(s.crop_name, language)} ({s.quantity_kg} {t("kgUnit")})
          </option>
        ))}
      </select>

      {loading ? (
        <SkeletonDashboard />
      ) : buyers.length === 0 ? (
        <EmptyState title={t("sellNoBuyerToday")} />
      ) : (
        <>
          <Card className="overflow-hidden">
            <div className="h-[240px] w-full">
              <MapContainer center={[fLat, fLng]} zoom={9} className="h-full w-full z-0">
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <CircleMarker center={[fLat, fLng]} radius={9} pathOptions={{ color: "#174D35", fillColor: "#E7A83E", fillOpacity: 0.9 }}>
                  <Popup>{user?.district}</Popup>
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
                        <p>{localizeMandiName(b.mandi_name, language)} ({t("kmAway", { km: b.distance_km })})</p>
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
              const perKgPrice = b.price_per_kg ?? Math.round(Number(b.price_per_quintal || 0) / 100);

              return (
                <Card
                  key={b.bid_id}
                  className={`p-5 ${idx === 0 ? "border-2 border-[#238653] bg-[#E8F3EA]/40" : ""}`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {idx === 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#174D35] text-[#E7A83E] text-[11px] font-extrabold">
                            <Award className="w-3.5 h-3.5" /> {t("sellBestBuyerBadge")}
                          </span>
                        )}
                        <span className="text-xs text-slate-500 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {b.posted_hours_ago}h
                        </span>
                      </div>

                      <h3 className="text-lg font-extrabold text-[#1D2B24] dark:text-white flex items-center gap-2">
                        <Store className="w-4 h-4 text-[#238653]" />
                        {b.business_name}
                      </h3>
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {localizeMandiName(b.mandi_name, language)} • {t("kmAway", { km: b.distance_km })}
                      </p>
                    </div>

                    <div className="flex flex-col sm:items-end gap-2 shrink-0">
                      <p className="text-2xl font-extrabold text-[#238653]">
                        {formatPerKg(perKgPrice, language, { isPerKg: true })}
                      </p>
                      <p className="text-xs font-bold text-[#174D35]">
                        {formatINR(b.estimated_net_return)}
                      </p>

                      {!b.interest_status ? (
                        <button
                          type="button"
                          disabled={sendingBidId === b.bid_id}
                          onClick={() => handleInterest(b.bid_id)}
                          className="min-h-[52px] px-5 py-2.5 rounded-2xl bg-[#238653] text-white text-sm font-extrabold hover:bg-[#174D35] flex items-center gap-2"
                        >
                          <Send className="w-4 h-4" />
                          <span>{t("sellToThisBuyer")}</span>
                        </button>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-3 py-1.5 rounded-xl bg-[#E8F3EA] text-[#174D35] text-xs font-extrabold">
                            {localizeStatus(b.interest_status, language)}
                          </span>
                          {b.interest_status === "accepted" && b.dealer_phone && (
                            <>
                              <a
                                href={`tel:${b.dealer_phone}`}
                                className="min-h-[48px] px-4 py-2 rounded-xl bg-[#174D35] text-white text-xs font-bold flex items-center gap-1.5"
                              >
                                <PhoneCall className="w-4 h-4" /> {t("callDealer")}
                              </a>
                              <a
                                href={`https://wa.me/91${cleanWa.slice(-10)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="min-h-[48px] px-4 py-2 rounded-xl bg-[#25D366] text-white text-xs font-bold flex items-center gap-1.5"
                              >
                                <MessageCircle className="w-4 h-4" /> {t("whatsappDealer")}
                              </a>
                            </>
                          )}
                        </div>
                      )}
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
