import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Mic,
  MicOff,
  MapPin,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Navigation,
  PhoneCall,
  Send,
} from "lucide-react";
import api, { getCachedData, setCachedData } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { usePreferences } from "../../context/PreferencesContext";
import { parsePriceSearchVoiceQuery } from "../../services/voiceIntents";
import { getErrorMessage } from "../../utils/format";
import { cropEmoji } from "../../utils/farmerHelpers";
import {
  formatPerKg,
  localizeCropName,
  localizeDistrict,
  localizeMandiName,
} from "../../utils/i18n";
import { Card } from "../../components/UI";
import FarmHeaderStrip from "../../components/FarmHeaderStrip";
import LanguageToggleButton from "../../components/LanguageToggleButton";
import { speakSentence } from "../../components/SpeakButton";

const CACHE_KEY = "apg_cached_latest_prices";

function haversineKm(lat1, lng1, lat2, lng2) {
  if (
    lat1 === null || lat1 === undefined ||
    lng1 === null || lng1 === undefined ||
    lat2 === null || lat2 === undefined ||
    lng2 === null || lng2 === undefined
  ) {
    return null;
  }
  const toRad = (v) => (Number(v) * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export default function MarketPricesPage() {
  const { user } = useAuth();
  const { language, t } = usePreferences();
  const navigate = useNavigate();

  const SpeechRecognition =
    typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const speechSupported = Boolean(SpeechRecognition);

  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [latestRows, setLatestRows] = useState([]);
  const [compareMarkets, setCompareMarkets] = useState([]);
  const [hasReturnAfterTransportCalc, setHasReturnAfterTransportCalc] = useState(false);

  const [selectedCropId, setSelectedCropId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("highest"); // highest | nearby
  const [showAll, setShowAll] = useState(false);

  const [loading, setLoading] = useState(true);
  const [fromCache, setFromCache] = useState(false);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);

  const farmerLat = user?.latitude ?? 11.0168;
  const farmerLng = user?.longitude ?? 76.9558;

  const loadBaseData = async () => {
    setLoading(true);
    setError("");
    setFromCache(false);
    try {
      const [cRes, mRes, pRes] = await Promise.all([
        api.get("/api/crops"),
        api.get("/api/mandis"),
        api.get("/api/prices/latest", { params: { limit: 100 } }),
      ]);
      setCrops(cRes.data || []);
      setMandis(mRes.data || []);
      setLatestRows(pRes.data || []);
      setCachedData(CACHE_KEY, {
        crops: cRes.data || [],
        mandis: mRes.data || [],
        rows: pRes.data || [],
      });
    } catch (err) {
      const cached = getCachedData(CACHE_KEY);
      if (cached) {
        setCrops(cached.crops || []);
        setMandis(cached.mandis || []);
        setLatestRows(cached.rows || []);
        setFromCache(true);
      } else {
        setError(getErrorMessage(err, language));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBaseData();
  }, []);

  // Fetch transport-adjusted return comparison whenever a single crop is selected
  useEffect(() => {
    if (!selectedCropId) {
      setCompareMarkets([]);
      setHasReturnAfterTransportCalc(false);
      return;
    }
    let active = true;
    api
      .get("/api/prices/compare", {
        params: {
          crop_id: selectedCropId,
          quantity: 5,
          farmer_lat: farmerLat,
          farmer_lng: farmerLng,
        },
      })
      .then((res) => {
        if (!active) return;
        const markets = res.data?.markets || [];
        setCompareMarkets(markets);
        setHasReturnAfterTransportCalc(
          markets.some((m) => m.net_return_per_quintal !== undefined && m.net_return_per_quintal !== null)
        );
      })
      .catch(() => {
        if (!active) return;
        setCompareMarkets([]);
        setHasReturnAfterTransportCalc(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCropId, farmerLat, farmerLng]);

  const mandiCoordMap = useMemo(() => {
    const map = {};
    for (const m of mandis) {
      map[m.id] = m;
    }
    return map;
  }, [mandis]);

  const activeCropObj = useMemo(
    () => crops.find((c) => c.id === selectedCropId) || null,
    [crops, selectedCropId]
  );

  const normalizedRows = useMemo(() => {
    // Prefer /api/prices/compare data when a specific crop chip is active and returned results
    if (selectedCropId && compareMarkets.length > 0) {
      return compareMarkets.map((m) => {
        const mInfo = mandiCoordMap[m.mandi_id];
        return {
          id: `${selectedCropId}-${m.mandi_id}`,
          crop_id: selectedCropId,
          crop_name: activeCropObj?.name || "",
          crop_name_ta: activeCropObj?.name_ta || "",
          mandi_id: m.mandi_id,
          mandi_name: m.mandi_name,
          district: m.district,
          latitude: m.latitude ?? mInfo?.latitude ?? null,
          longitude: m.longitude ?? mInfo?.longitude ?? null,
          contact_phone: m.contact_phone || mInfo?.contact_phone || null,
          modal_price: m.modal_price,
          net_return_per_quintal: m.net_return_per_quintal,
          distance_km: m.straight_line_distance_km,
          fromTransportCalc: true,
        };
      });
    }

    return latestRows
      .filter((r) => !selectedCropId || r.crop_id === selectedCropId)
      .map((r) => {
        const mInfo = mandiCoordMap[r.mandi_id];
        const dist = mInfo
          ? haversineKm(farmerLat, farmerLng, mInfo.latitude, mInfo.longitude)
          : null;
        return {
          id: r.id || `${r.crop_id}-${r.mandi_id}`,
          crop_id: r.crop_id,
          crop_name: r.crop_name,
          crop_name_ta: r.crop_name_ta,
          mandi_id: r.mandi_id,
          mandi_name: r.mandi_name,
          district: r.district,
          latitude: mInfo?.latitude ?? null,
          longitude: mInfo?.longitude ?? null,
          contact_phone: mInfo?.contact_phone || null,
          modal_price: r.modal_price,
          net_return_per_quintal: null,
          distance_km: dist,
          fromTransportCalc: false,
        };
      });
  }, [selectedCropId, compareMarkets, activeCropObj, latestRows, mandiCoordMap, farmerLat, farmerLng]);

  const displayRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = normalizedRows.filter((r) => {
      if (!q) return true;
      const cropEn = (r.crop_name || "").toLowerCase();
      const cropTa = (r.crop_name_ta || "").toLowerCase();
      const mandiEn = (r.mandi_name || "").toLowerCase();
      const mandiTa = localizeMandiName(r.mandi_name, "ta").toLowerCase();
      const dist = (r.district || "").toLowerCase();
      return (
        cropEn.includes(q) ||
        cropTa.includes(q) ||
        mandiEn.includes(q) ||
        mandiTa.includes(q) ||
        dist.includes(q)
      );
    });

    const sorted = [...filtered].sort((a, b) => {
      if (sortBy === "nearby") {
        const da = a.distance_km ?? 99999;
        const db = b.distance_km ?? 99999;
        return da - db;
      }
      if (a.fromTransportCalc && b.fromTransportCalc) {
        return Number(b.net_return_per_quintal || 0) - Number(a.net_return_per_quintal || 0);
      }
      return Number(b.modal_price || 0) - Number(a.modal_price || 0);
    });

    return sorted;
  }, [normalizedRows, searchQuery, sortBy]);

  const speakTopResult = (nextCropId, nextSort, nextSearchText) => {
    // Compute immediately on current latestRows/crops so feedback is deterministic and crisp
    const q = (nextSearchText || "").trim().toLowerCase();
    const candidates = latestRows
      .filter((r) => {
        if (nextCropId && r.crop_id !== nextCropId) return false;
        if (q) {
          return (
            (r.crop_name || "").toLowerCase().includes(q) ||
            (r.crop_name_ta || "").toLowerCase().includes(q) ||
            (r.mandi_name || "").toLowerCase().includes(q)
          );
        }
        return true;
      })
      .map((r) => {
        const mInfo = mandiCoordMap[r.mandi_id];
        return {
          ...r,
          distance_km: mInfo ? haversineKm(farmerLat, farmerLng, mInfo.latitude, mInfo.longitude) : 99999,
        };
      })
      .sort((a, b) =>
        nextSort === "nearby"
          ? a.distance_km - b.distance_km
          : Number(b.modal_price || 0) - Number(a.modal_price || 0)
      );

    if (candidates.length === 0) {
      speakSentence(t("pricesVoiceNoMatch"), language);
      return;
    }

    const top = candidates[0];
    const perKg = Math.round(Number(top.modal_price || 0) / 100);
    const spoken = t("pricesVoiceResultSpoken", {
      crop: localizeCropName({ name: top.crop_name, name_ta: top.crop_name_ta }, language),
      mandi: localizeMandiName(top.mandi_name, language),
      price: perKg,
    });
    speakSentence(spoken, language);
  };

  const toggleVoiceSearch = (overrideLang) => {
    if (!speechSupported) return;
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const startLang = overrideLang || (language === "en" ? "en-IN" : "ta-IN");
    const rec = new SpeechRecognition();
    rec.lang = startLang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = (ev) => {
      setListening(false);
      // Fallback from ta-IN to en-IN if browser lacks Tamil speech recognition
      if (startLang === "ta-IN" && ev?.error === "language-not-supported") {
        toggleVoiceSearch("en-IN");
      }
    };
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || "";
      if (!transcript) return;
      const parsed = parsePriceSearchVoiceQuery(transcript, crops);
      const lower = transcript.toLowerCase();
      const matchedMandi = mandis.find((m) => {
        const enName = (m.name || "").toLowerCase();
        const taName = localizeMandiName(m.name, "ta").toLowerCase();
        const dist = (m.district || "").toLowerCase();
        return (
          (enName && lower.includes(enName.split(" ")[0])) ||
          (taName && lower.includes(taName.split(" ")[0])) ||
          (dist && lower.includes(dist))
        );
      });

      const nextCropId = parsed.matchedCrop ? parsed.matchedCrop.id : selectedCropId;
      const nextSort = parsed.sortBy || sortBy;
      const nextSearch = matchedMandi
        ? matchedMandi.name
        : parsed.matchedCrop
        ? ""
        : parsed.searchText;

      if (parsed.matchedCrop) {
        setSelectedCropId(parsed.matchedCrop.id);
      }
      setSearchQuery(nextSearch);
      if (parsed.sortBy) {
        setSortBy(parsed.sortBy);
      }
      setShowAll(false);
      speakTopResult(nextCropId, nextSort, nextSearch);
    };
    recognitionRef.current = rec;
    rec.start();
  };

  const visibleRows = showAll ? displayRows : displayRows.slice(0, 3);
  const remainingCount = Math.max(0, displayRows.length - 3);

  return (
    <div className="space-y-4">
      <FarmHeaderStrip
        photoKey="prices"
        title={t("pricesHeaderTitle")}
        subtitle={t("pricesHeaderSub")}
        speakText={`${t("pricesHeaderTitle")}. ${t("pricesHeaderSub")}`}
        showBack
        backTo="/farmer"
        rightActions={<LanguageToggleButton variant="dark" />}
      />

      {fromCache && (
        <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs font-bold flex items-center justify-between gap-2">
          <span>
            <span className="inline-block px-2 py-0.5 rounded-lg bg-[#E7A83E] text-[#1D2B24] mr-2">
              {t("cachedPriceBadge")}
            </span>
            {t("cachedNotice")}
          </span>
          <button
            type="button"
            onClick={loadBaseData}
            className="px-3 py-1.5 rounded-xl bg-[#174D35] text-white text-xs font-bold shrink-0"
          >
            {t("retry")}
          </button>
        </div>
      )}

      {/* Search bar with round Mic button inside it (hidden if unsupported) */}
      <div className="relative flex items-center">
        <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setShowAll(false);
          }}
          placeholder={t("pricesSearchPlaceholder")}
          className={`w-full min-h-[56px] pl-11 ${
            speechSupported ? "pr-16" : "pr-4"
          } rounded-2xl bg-white dark:bg-slate-900 border-2 border-emerald-900/15 dark:border-slate-700 text-sm sm:text-base font-semibold focus:outline-none focus:border-[#238653]`}
        />
        {speechSupported && (
          <button
            type="button"
            onClick={() => toggleVoiceSearch()}
            aria-label={t("voiceHelpAria")}
            className={`w-11 h-11 rounded-full flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 shadow-sm transition-colors ${
              listening
                ? "bg-red-600 text-white"
                : "bg-[#174D35] hover:bg-[#238653] text-[#E7A83E]"
            }`}
          >
            {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>
        )}
      </div>

      {listening && (
        <p className="text-xs font-bold text-red-600 px-1">{t("pricesMicListening")}</p>
      )}

      {/* Crop Chips */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => {
            setSelectedCropId("");
            setShowAll(false);
          }}
          className={`min-h-[48px] px-4 rounded-2xl text-xs sm:text-sm font-extrabold whitespace-nowrap border transition-colors ${
            !selectedCropId
              ? "bg-[#174D35] text-white border-[#174D35]"
              : "bg-white dark:bg-slate-900 text-[#1D2B24] dark:text-slate-200 border-slate-200 dark:border-slate-700"
          }`}
        >
          {t("pricesAllCrops")}
        </button>
        {crops.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              setSelectedCropId(c.id);
              setShowAll(false);
            }}
            className={`min-h-[48px] px-4 rounded-2xl text-xs sm:text-sm font-extrabold whitespace-nowrap border inline-flex items-center gap-1.5 transition-colors ${
              selectedCropId === c.id
                ? "bg-[#174D35] text-white border-[#174D35]"
                : "bg-white dark:bg-slate-900 text-[#1D2B24] dark:text-slate-200 border-slate-200 dark:border-slate-700"
            }`}
          >
            <span aria-hidden="true">{cropEmoji(c.name)}</span>
            <span>{localizeCropName(c, language)}</span>
          </button>
        ))}
      </div>

      {/* Two Big Sort Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setSortBy("highest")}
          className={`min-h-[56px] px-3 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 border-2 transition-colors ${
            sortBy === "highest"
              ? "bg-[#E7A83E] text-[#1D2B24] border-[#E7A83E]"
              : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
          }`}
        >
          <TrendingUp className="w-5 h-5 shrink-0" />
          <span>{t("pricesSortHighest")}</span>
        </button>
        <button
          type="button"
          onClick={() => setSortBy("nearby")}
          className={`min-h-[56px] px-3 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 border-2 transition-colors ${
            sortBy === "nearby"
              ? "bg-[#174D35] text-white border-[#174D35]"
              : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
          }`}
        >
          <MapPin className="w-5 h-5 shrink-0" />
          <span>{t("pricesSortNearby")}</span>
        </button>
      </div>

      {/* Results List */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
          ))}
        </div>
      ) : error ? (
        <Card className="p-6 text-center space-y-3 border-red-200 bg-red-50/40">
          <p className="text-sm font-semibold text-red-800">{error}</p>
          <button
            type="button"
            onClick={loadBaseData}
            className="min-h-[52px] px-5 rounded-2xl bg-[#174D35] text-white text-sm font-extrabold inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" /> {t("retry")}
          </button>
        </Card>
      ) : displayRows.length === 0 ? (
        <Card className="p-6 text-center text-sm font-semibold text-slate-600">
          {t("pricesNoResults")}
        </Card>
      ) : (
        <div className="space-y-3">
          {visibleRows.map((row, idx) => {
            const isTopBest = idx === 0;
            const showProfitBadge =
              isTopBest && hasReturnAfterTransportCalc && row.fromTransportCalc && sortBy === "highest";

            return (
              <Card
                key={row.id}
                className={`p-4 space-y-2 ${
                  isTopBest
                    ? "bg-[#E8F3EA] dark:bg-emerald-950/60 border-2 border-[#238653] shadow-md"
                    : "bg-white dark:bg-slate-900 border border-emerald-900/10"
                }`}
              >
                {isTopBest && (
                  <div className="inline-flex items-center px-3 py-1 rounded-full bg-[#174D35] text-[#E7A83E] text-xs font-extrabold">
                    {showProfitBadge ? t("pricesBestProfitBadge") : t("pricesHighestBadge")}
                  </div>
                )}

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-3xl leading-none shrink-0" aria-hidden="true">
                      {cropEmoji(row.crop_name)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-base sm:text-lg font-extrabold text-[#1D2B24] dark:text-white truncate">
                        {localizeMandiName(row.mandi_name, language)}
                      </p>
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                        {localizeCropName({ name: row.crop_name, name_ta: row.crop_name_ta }, language)}
                        {row.district ? ` • ${localizeDistrict(row.district, language)}` : ""}
                        {" • "}
                        {row.distance_km !== null && row.distance_km !== undefined
                          ? t("kmAway", { km: row.distance_km })
                          : t("pricesDistanceUnknown")}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`font-extrabold leading-none ${
                        isTopBest
                          ? "text-2xl sm:text-3xl text-[#174D35] dark:text-emerald-200"
                          : "text-xl sm:text-2xl text-[#238653] dark:text-emerald-300"
                      }`}
                    >
                      {formatPerKg(row.modal_price, language)}
                    </p>
                  </div>
                </div>

                {/* LOCATION (Directions), CONTACT (if phone present), REQUEST */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-900/10">
                  {row.latitude !== null && row.longitude !== null && (
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${row.latitude},${row.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#174D35] dark:text-emerald-200 text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-[#E8F3EA]"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>{t("directionsLabel")}</span>
                    </a>
                  )}

                  {row.contact_phone && (
                    <a
                      href={`tel:${row.contact_phone}`}
                      className="min-h-[44px] px-3 rounded-xl bg-[#174D35] text-white text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-[#238653]"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>{t("callDealer")}</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/farmer/sell?crop_id=${row.crop_id}&mandi_id=${row.mandi_id}`)
                    }
                    className="ml-auto min-h-[44px] px-4 rounded-xl bg-[#E7A83E] text-[#1D2B24] text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-amber-400"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{t("pricesSellRequestBtn")}</span>
                  </button>
                </div>
              </Card>
            );
          })}

          {remainingCount > 0 && (
            <button
              type="button"
              onClick={() => setShowAll(!showAll)}
              className="w-full min-h-[56px] rounded-2xl bg-white dark:bg-slate-900 border-2 border-[#174D35]/20 text-[#174D35] dark:text-emerald-200 font-extrabold text-sm flex items-center justify-center gap-2 hover:bg-[#E8F3EA]"
            >
              {showAll ? (
                <>
                  <ChevronUp className="w-5 h-5" />
                  <span>{t("showLess")}</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-5 h-5" />
                  <span>{t("pricesMoreCount", { count: remainingCount })}</span>
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
