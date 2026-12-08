import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Navigation,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  Send,
  Store,
  Ticket,
  TrendingUp,
} from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { usePreferences } from "../../context/PreferencesContext";
import { formatDate, formatINR, getErrorMessage, toWhatsAppNumber } from "../../utils/format";
import {
  getCropEmoji,
  parseVoiceCrop,
  parseVoiceQuantityKg,
} from "../../utils/farmerHelpers";
import {
  formatPerKg,
  localizeCropName,
  localizeDistrict,
  localizeMandiName,
} from "../../utils/i18n";
import { Card } from "../../components/UI";
import FarmHeaderStrip from "../../components/FarmHeaderStrip";
import LanguageToggleButton from "../../components/LanguageToggleButton";
import SaveAccountModal from "../../components/SaveAccountModal";
import { triggerNotificationsRefresh } from "../../components/NotificationBell";

const QUICK_WEIGHTS = [100, 250, 500, 1000, 2000];

function GradeSampleArt({ grade }) {
  if (grade === "A") {
    return (
      <svg viewBox="0 0 64 48" className="w-14 h-11 shrink-0 rounded-xl bg-emerald-50 border border-emerald-200 p-1" aria-hidden="true">
        <circle cx="20" cy="24" r="11" fill="#DC2626" />
        <circle cx="42" cy="24" r="11" fill="#EF4444" />
        <circle cx="17" cy="20" r="3" fill="#FCA5A5" opacity="0.7" />
        <circle cx="39" cy="20" r="3" fill="#FCA5A5" opacity="0.7" />
        <path d="M18 11 L20 15 L23 11 M40 11 L42 15 L45 11" stroke="#15803D" strokeWidth="2" fill="none" />
      </svg>
    );
  }
  if (grade === "B") {
    return (
      <svg viewBox="0 0 64 48" className="w-14 h-11 shrink-0 rounded-xl bg-amber-50 border border-amber-200 p-1" aria-hidden="true">
        <circle cx="20" cy="26" r="9.5" fill="#DC2626" />
        <circle cx="42" cy="24" r="10.5" fill="#EA580C" />
        <circle cx="31" cy="18" r="8" fill="#EF4444" opacity="0.9" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 48" className="w-14 h-11 shrink-0 rounded-xl bg-slate-100 border border-slate-200 p-1" aria-hidden="true">
      <circle cx="17" cy="28" r="7.5" fill="#B91C1C" />
      <circle cx="33" cy="24" r="9" fill="#D97706" />
      <circle cx="48" cy="29" r="6.5" fill="#DC2626" />
      <circle cx="35" cy="26" r="1.5" fill="#78350F" />
    </svg>
  );
}

async function resizeImageToJpegBlob(file, maxSide = 1024, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read_error"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("image_decode_error"));
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const scale = Math.min(1, maxSide / Math.max(w, h));
        const outW = Math.max(1, Math.round(w * scale));
        const outH = Math.max(1, Math.round(h * scale));

        const canvas = document.createElement("canvas");
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, outW, outH);
        ctx.drawImage(img, 0, 0, outW, outH);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("canvas_blob_error"));
              return;
            }
            resolve({
              blob,
              previewUrl: URL.createObjectURL(blob),
            });
          },
          "image/jpeg",
          quality
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function FarmerSellWizardPage() {
  const { user, refreshMe } = useAuth();
  const { showToast } = useToast();
  const { language, t } = usePreferences();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preCropId = searchParams.get("crop_id") || "";
  const preMandiId = searchParams.get("mandi_id") || "";

  const SpeechRecognition =
    typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const speechSupported = Boolean(SpeechRecognition);

  const [step, setStep] = useState(1); // 1 Crop, 2 Quantity, 3 Quality + Photo, 4 Result
  const [crops, setCrops] = useState([]);
  const [loadingCrops, setLoadingCrops] = useState(true);

  const [selectedCrop, setSelectedCrop] = useState(null);
  const [preferredMandiId, setPreferredMandiId] = useState(preMandiId);
  const [quantityKg, setQuantityKg] = useState(500);
  const [grade, setGrade] = useState("B");

  // Compulsory crop photo kept in memory so network retries never force retake
  const [photoBlob, setPhotoBlob] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState("");
  const [cameraBlockedHint, setCameraBlockedHint] = useState(false);

  // Submission state
  const [createdStockId, setCreatedStockId] = useState(null);
  const [photoUploaded, setPhotoUploaded] = useState(false);
  const [uploadFailed, setUploadFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [matchingError, setMatchingError] = useState("");
  const [buyers, setBuyers] = useState([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [resultSort, setResultSort] = useState("profit"); // profit | distance
  const [matchLoaded, setMatchLoaded] = useState(false);

  const [sendingBidId, setSendingBidId] = useState("");
  const [sentBidIds, setSentBidIds] = useState({});

  // Guest OTP prompt continuing automatically after verification
  const [showSaveModal, setShowSaveModal] = useState(false);
  const pendingResumeRef = useRef(false);

  // Voice input on Step 1 & 2
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);

  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  useEffect(() => {
    api
      .get("/api/crops")
      .then((res) => {
        const list = res.data || [];
        setCrops(list);
        if (preCropId) {
          const found = list.find((c) => c.id === preCropId);
          if (found) {
            setSelectedCrop(found);
            setStep(2);
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoadingCrops(false));
  }, [preCropId]);

  useEffect(() => {
    if (preMandiId) setPreferredMandiId(preMandiId);
  }, [preMandiId]);

  // Check camera permission cleanly so blocked cameras immediately reveal the gallery guide
  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "camera" })
        .then((res) => {
          if (res.state === "denied") setCameraBlockedHint(true);
          res.onchange = () => setCameraBlockedHint(res.state === "denied");
        })
        .catch(() => {});
    }
  }, []);

  // Revoke old preview object URL when replaced or unmounted
  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        try {
          URL.revokeObjectURL(photoPreviewUrl);
        } catch {
          // Ignore
        }
      }
    };
  }, [photoPreviewUrl]);

  const handlePhotoFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const { blob, previewUrl } = await resizeImageToJpegBlob(file, 1024, 0.7);
      if (photoPreviewUrl) {
        try {
          URL.revokeObjectURL(photoPreviewUrl);
        } catch {
          // Ignore
        }
      }
      setPhotoBlob(blob);
      setPhotoPreviewUrl(previewUrl);
      setUploadFailed(false);
      // New photo means if a stock wasn't uploaded yet, it's ready; if stock existed without upload, keep same stock ID
      setPhotoUploaded(false);
    } catch {
      showToast(t("errInvalidFileType"), "error");
    }
  };

  const handleOpenCamera = async () => {
    if (typeof navigator !== "undefined" && navigator.mediaDevices === undefined) {
      setCameraBlockedHint(true);
    }
    cameraInputRef.current?.click();
  };

  const fetchBestBuyerForStock = async (stockId, sortMode = resultSort) => {
    setMatchLoaded(false);
    setMatchingError("");
    const res = await api.get("/api/matching/best-buyers", {
      params: {
        stock_id: stockId,
        sort: sortMode,
        limit: 5,
        ...(preferredMandiId ? { preferred_mandi_id: preferredMandiId } : {}),
      },
    });
    const list = res.data?.buyers || [];
    setBuyers(list);
    setTotalMatches(res.data?.total_matches ?? list.length);
    const initialSent = {};
    list.forEach((b) => {
      if (b.interest_status === "pending" || b.interest_status === "accepted") {
        initialSent[b.bid_id] = true;
      }
    });
    setSentBidIds((prev) => ({ ...prev, ...initialSent }));
    setMatchLoaded(true);
  };

  const submitStockAndPhoto = async (overrideStockId = createdStockId, overrideUploaded = photoUploaded) => {
    if (!selectedCrop || !photoBlob) return;
    setSubmitting(true);
    setUploadFailed(false);
    setMatchingError("");
    setStep(4);

    let stockId = overrideStockId;
    try {
      // 1. Create FarmerStock only once (never duplicate on upload retry)
      if (!stockId) {
        const stockRes = await api.post("/api/stock", {
          crop_id: selectedCrop.id,
          quantity_kg: Number(quantityKg),
          grade,
          photo_required: true,
        });
        stockId = stockRes.data.id;
        setCreatedStockId(stockId);
      }

      // 2. Upload resized JPEG photo to POST /api/stock/{id}/photo
      let isUploaded = overrideUploaded;
      if (!isUploaded) {
        const fd = new FormData();
        fd.append("file", photoBlob, "crop-photo.jpg");
        try {
          await api.post(`/api/stock/${stockId}/photo`, fd, {
            headers: { "Content-Type": "multipart/form-data" },
          });
          isUploaded = true;
          setPhotoUploaded(true);
          setUploadFailed(false);
        } catch {
          // Keep photoBlob in memory & keep stockId! Never create a second stock or ask for retake.
          setUploadFailed(true);
          setSubmitting(false);
          return;
        }
      }

      // 3. ONLY after photo upload succeeds, fetch best buyer match
      if (isUploaded) {
        await fetchBestBuyerForStock(stockId);
      }
    } catch (err) {
      setMatchingError(getErrorMessage(err, language));
    } finally {
      setSubmitting(false);
    }
  };

  // Auto-retry photo upload automatically when browser regains network connectivity
  useEffect(() => {
    if (!uploadFailed || !createdStockId || !photoBlob || photoUploaded) return;
    const onOnline = () => {
      submitStockAndPhoto(createdStockId, false);
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [uploadFailed, createdStockId, photoBlob, photoUploaded]);

  const handleFindBuyerClick = () => {
    if (!photoBlob) return;
    if (!user || user.is_guest) {
      pendingResumeRef.current = true;
      setShowSaveModal(true);
      return;
    }
    submitStockAndPhoto();
  };

  const handleAccountVerified = async () => {
    await refreshMe().catch(() => {});
    if (pendingResumeRef.current) {
      pendingResumeRef.current = false;
      submitStockAndPhoto(null, false);
    }
  };

  const handleSendToDealer = async (buyer) => {
    if (!createdStockId || !buyer) return;
    setSendingBidId(buyer.bid_id);
    try {
      await api.post("/api/farmer/interests", {
        farmer_stock_id: createdStockId,
        bid_id: buyer.bid_id,
      });
      setSentBidIds((prev) => ({ ...prev, [buyer.bid_id]: true }));
      triggerNotificationsRefresh();
      showToast(t("sellSentToDealer"));
    } catch (err) {
      showToast(getErrorMessage(err, language), "error");
    } finally {
      setSendingBidId("");
    }
  };

  const sortedBuyers = useMemo(() => {
    const arr = [...buyers];
    arr.sort((a, b) => {
      if (preferredMandiId) {
        const aPref = a.mandi_id === preferredMandiId ? 0 : 1;
        const bPref = b.mandi_id === preferredMandiId ? 0 : 1;
        if (aPref !== bPref) return aPref - bPref;
      }
      if (resultSort === "distance") {
        return Number(a.distance_km ?? 999999) - Number(b.distance_km ?? 999999);
      }
      return Number(b.estimated_net_return ?? 0) - Number(a.estimated_net_return ?? 0);
    });
    return arr;
  }, [buyers, resultSort, preferredMandiId]);

  const handleSortToggle = (nextSort) => {
    setResultSort(nextSort);
    if (createdStockId && photoUploaded) {
      fetchBestBuyerForStock(createdStockId, nextSort).catch(() => {});
    }
  };

  const toggleWizardMic = () => {
    if (!speechSupported) return;
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = language === "en" ? "en-IN" : "ta-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || "";
      if (!transcript) return;
      if (step === 1) {
        const matched = parseVoiceCrop(transcript, crops);
        if (matched) {
          setSelectedCrop(matched);
          setStep(2);
        }
      } else if (step === 2) {
        const parsedQty = parseVoiceQuantityKg(transcript);
        if (parsedQty) setQuantityKg(parsedQty);
      }
    };
    recRef.current = rec;
    rec.start();
  };

  const stepQuestion =
    step === 1
      ? t("sellStep1Title")
      : step === 2
      ? t("sellStep2Title")
      : step === 3
      ? `${t("sellStep3Title")}. ${t("sellQualityNote")}`
      : t("sellStep4Title");

  const handleBackStep = () => {
    if (step > 1) {
      setStep((s) => s - 1);
    } else {
      navigate("/farmer");
    }
  };

  return (
    <div className="space-y-5">
      <SaveAccountModal
        open={showSaveModal}
        reasonText={t("sellNeedAccountContinue")}
        onClose={() => setShowSaveModal(false)}
        onSaved={handleAccountVerified}
      />

      <FarmHeaderStrip
        photoKey="sell"
        title={t("sellHeaderTitle")}
        subtitle={`${t("sellStepOf", { step })} • ${stepQuestion.split(".")[0]}`}
        speakText={stepQuestion}
        showBack
        backTo={step === 1 ? "/farmer" : undefined}
        rightActions={<LanguageToggleButton variant="dark" />}
      />

      {/* Explicit step back button for steps 2-4 when needed */}
      {step > 1 && (
        <button
          type="button"
          onClick={handleBackStep}
          className="min-h-[44px] px-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-[#174D35] dark:text-emerald-200"
        >
          ← {t("back")} ({t("sellStepOf", { step: step - 1 })})
        </button>
      )}

      {/* STEP 1: Crop Grid */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold text-[#174D35] dark:text-emerald-200">
              {t("sellStep1Title")}
            </h2>
            {speechSupported && (
              <button
                type="button"
                onClick={toggleWizardMic}
                aria-label={t("voiceHelpAria")}
                className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${
                  listening ? "bg-red-600 text-white" : "bg-[#174D35] text-[#E7A83E]"
                }`}
              >
                {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
            )}
          </div>

          {loadingCrops ? (
            <div className="grid grid-cols-2 gap-3 animate-pulse">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-28 rounded-3xl bg-slate-200/70 dark:bg-slate-800" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {crops.map((c) => {
                const chosen = selectedCrop?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedCrop(c);
                      setCreatedStockId(null);
                      setPhotoUploaded(false);
                      setStep(2);
                    }}
                    className={`min-h-[96px] p-4 rounded-3xl border-2 flex flex-col items-center justify-center gap-2 text-center transition-all ${
                      chosen
                        ? "bg-[#E8F3EA] border-[#238653] text-[#174D35] shadow-md"
                        : "bg-white dark:bg-slate-900 border-emerald-900/10 text-[#1D2B24] dark:text-white hover:border-[#238653]"
                    }`}
                  >
                    <span className="text-4xl leading-none" aria-hidden="true">
                      {getCropEmoji(c.name)}
                    </span>
                    <span className="text-base font-extrabold leading-tight">
                      {localizeCropName(c, language)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* STEP 2: Quantity */}
      {step === 2 && (
        <Card className="p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold text-[#174D35] dark:text-emerald-200">
              {t("sellStep2Title")}
            </h2>
            {speechSupported && (
              <button
                type="button"
                onClick={toggleWizardMic}
                aria-label={t("voiceHelpAria")}
                className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${
                  listening ? "bg-red-600 text-white" : "bg-[#174D35] text-[#E7A83E]"
                }`}
              >
                {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
            )}
          </div>

          <div className="py-5 px-4 rounded-3xl bg-[#E8F3EA] dark:bg-emerald-950/50 text-center">
            <span className="text-4xl sm:text-5xl font-extrabold text-[#174D35] dark:text-emerald-200">
              {quantityKg}
            </span>
            <span className="ml-2 text-xl font-extrabold text-[#238653] dark:text-emerald-300">
              {t("kgUnit")}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setQuantityKg((q) => Math.max(50, Number(q) - 50))}
              className="min-h-[64px] rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 font-extrabold text-lg text-[#1D2B24] dark:text-white"
            >
              {t("sellMinus50")}
            </button>
            <button
              type="button"
              onClick={() => setQuantityKg((q) => Math.min(50000, Number(q) + 50))}
              className="min-h-[64px] rounded-2xl bg-[#E8F3EA] hover:bg-[#d5ebd9] font-extrabold text-lg text-[#174D35]"
            >
              {t("sellPlus50")}
            </button>
          </div>

          <div className="flex flex-wrap gap-2 justify-center">
            {QUICK_WEIGHTS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setQuantityKg(w)}
                className={`min-h-[52px] px-4 rounded-2xl font-extrabold text-sm border-2 ${
                  Number(quantityKg) === w
                    ? "bg-[#174D35] text-white border-[#174D35]"
                    : "bg-white dark:bg-slate-900 text-[#1D2B24] dark:text-slate-200 border-slate-200 dark:border-slate-700"
                }`}
              >
                {w} {t("kgUnit")}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setStep(3)}
            className="w-full min-h-[64px] rounded-2xl bg-[#238653] text-white font-extrabold text-lg hover:bg-[#174D35]"
          >
            → {t("sellStep3Title")}
          </button>
        </Card>
      )}

      {/* STEP 3: Quality Grade + COMPULSORY Crop Photo */}
      {step === 3 && (
        <div className="space-y-4">
          <Card className="p-5 space-y-3">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#174D35] dark:text-emerald-200">
              {t("sellStep3Title")}
            </h2>

            <div className="space-y-2.5">
              {[
                { key: "A", title: t("sellGradeA"), desc: t("sellGradeASample") },
                { key: "B", title: t("sellGradeB"), desc: t("sellGradeBSample") },
                { key: "C", title: t("sellGradeC"), desc: t("sellGradeCSample") },
              ].map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setGrade(g.key)}
                  className={`w-full min-h-[76px] p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 text-left transition-colors ${
                    grade === g.key
                      ? "bg-[#E8F3EA] dark:bg-emerald-950/60 border-[#238653] text-[#174D35] dark:text-emerald-200"
                      : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block text-base sm:text-lg font-extrabold">{g.title}</span>
                    <span className="block text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      {g.desc}
                    </span>
                  </div>
                  <GradeSampleArt grade={g.key} />
                </button>
              ))}
            </div>
          </Card>

          {/* Compulsory Crop Photo Capture Card */}
          <Card className="p-5 space-y-4 border-2 border-[#E7A83E]/70">
            <div className="flex items-center justify-between gap-2">
              <span className="text-base font-extrabold text-[#174D35] dark:text-emerald-200">
                {t("sellTakePhotoBtn")}
              </span>
              <span className="px-3 py-1 rounded-full bg-red-100 text-red-800 text-xs font-extrabold">
                {t("sellPhotoMandatory")}
              </span>
            </div>

            {/* Hidden camera & gallery file inputs */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoFile}
              className="hidden"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoFile}
              className="hidden"
            />

            {!photoBlob ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleOpenCamera}
                  className="w-full min-h-[68px] px-4 rounded-2xl bg-[#174D35] hover:bg-[#238653] text-white font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-sm"
                >
                  <Camera className="w-6 h-6 text-[#E7A83E]" />
                  <span>{t("sellTakePhotoBtn")}</span>
                </button>

                {cameraBlockedHint && (
                  <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-950 leading-relaxed">
                    {t("sellCameraDeniedHint")}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="w-full min-h-[52px] px-4 rounded-2xl bg-[#F6F8F5] dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-bold text-[#174D35] dark:text-emerald-200 flex items-center justify-center gap-2"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>{t("sellChooseGallery")}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#E8F3EA] text-[#174D35] text-sm font-extrabold">
                  <span>{t("sellPhotoAdded")}</span>
                  <button
                    type="button"
                    onClick={handleOpenCamera}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#238653]/30 text-xs font-extrabold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> {t("sellRetakePhoto")}
                  </button>
                </div>

                {photoPreviewUrl && (
                  <img
                    src={photoPreviewUrl}
                    alt={t("sellPhotoAdded")}
                    className="w-full max-h-56 object-cover rounded-2xl border border-emerald-900/15"
                  />
                )}

                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="w-full min-h-[44px] text-xs font-bold text-[#174D35] dark:text-emerald-300 underline"
                >
                  {t("sellChooseGallery")}
                </button>
              </div>
            )}

            <p className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 leading-relaxed">
              {t("sellQualityNote")}
            </p>

            <div className="space-y-1.5">
              <button
                type="button"
                disabled={!photoBlob}
                onClick={handleFindBuyerClick}
                className="w-full min-h-[64px] rounded-2xl bg-[#238653] text-white font-extrabold text-lg hover:bg-[#174D35] disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed transition-colors"
              >
                {t("sellFindBuyer")}
              </button>
              {!photoBlob && (
                <p className="text-center text-xs font-extrabold text-red-700">
                  {t("sellTakePhotoFirstHint")}
                </p>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* STEP 4: Upload & Best Buyer Result */}
      {step === 4 && (
        <div className="space-y-4">
          {submitting ? (
            <Card className="p-8 text-center space-y-4">
              <Loader2 className="w-10 h-10 text-[#238653] animate-spin mx-auto" />
              <p className="text-base font-extrabold text-[#174D35] dark:text-emerald-200">
                {t("sellUploadingStock")}
              </p>
            </Card>
          ) : uploadFailed ? (
            <Card className="p-6 text-center space-y-4 border-2 border-amber-300 bg-amber-50/60">
              {photoPreviewUrl && (
                <img
                  src={photoPreviewUrl}
                  alt={t("sellPhotoAdded")}
                  className="w-32 h-24 mx-auto object-cover rounded-2xl border border-amber-300"
                />
              )}
              <div className="space-y-1">
                <h3 className="text-lg font-extrabold text-red-800">{t("sellUploadFailed")}</h3>
                <p className="text-xs font-semibold text-amber-950">{t("sellUploadFailedHint")}</p>
                <p className="text-[11px] text-slate-600">{t("sellAutoRetrying")}</p>
              </div>
              <button
                type="button"
                onClick={() => submitStockAndPhoto(createdStockId, false)}
                className="w-full min-h-[60px] rounded-2xl bg-[#174D35] text-white font-extrabold text-base flex items-center justify-center gap-2 hover:bg-[#238653]"
              >
                <RefreshCw className="w-5 h-5" />
                <span>{t("sellRetryUpload")}</span>
              </button>
            </Card>
          ) : matchingError ? (
            <Card className="p-6 text-center space-y-4 border-red-200 bg-red-50/40">
              <p className="text-sm font-bold text-red-800">{matchingError}</p>
              <button
                type="button"
                onClick={() => submitStockAndPhoto(createdStockId, photoUploaded)}
                className="min-h-[56px] px-6 rounded-2xl bg-[#174D35] text-white font-extrabold text-sm"
              >
                {t("retry")}
              </button>
            </Card>
          ) : matchLoaded && sortedBuyers.length > 0 ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold text-[#174D35] dark:text-emerald-200">
                  {t("sellTopCountTitle", { count: sortedBuyers.length })}
                </h2>
              </div>

              {/* Two big toggle buttons above the list */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSortToggle("profit")}
                  className={`min-h-[56px] px-3 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 border-2 transition-colors ${
                    resultSort === "profit"
                      ? "bg-[#E7A83E] text-[#1D2B24] border-[#E7A83E]"
                      : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  <TrendingUp className="w-5 h-5 shrink-0" />
                  <span>{t("sellSortProfit")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSortToggle("distance")}
                  className={`min-h-[56px] px-3 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 border-2 transition-colors ${
                    resultSort === "distance"
                      ? "bg-[#174D35] text-white border-[#174D35]"
                      : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  <MapPin className="w-5 h-5 shrink-0" />
                  <span>{t("sellSortNearby")}</span>
                </button>
              </div>

              {sortedBuyers.map((b, idx) => {
                const rank = idx + 1;
                const priceKg = Number(
                  b.price_per_kg ?? Math.round(Number(b.price_per_quintal || 0) / 100)
                );
                const totalAmount = Math.round(priceKg * Number(quantityKg || 0));
                const isAccepted = b.interest_status === "accepted";
                const isSent = Boolean(sentBidIds[b.bid_id]) || b.interest_status === "pending" || isAccepted;
                const isBusy = sendingBidId === b.bid_id;

                return (
                  <Card
                    key={b.bid_id}
                    className={`p-4 sm:p-5 space-y-4 bg-white dark:bg-slate-900 ${
                      rank === 1
                        ? "border-2 border-[#238653] shadow-md"
                        : "border border-emerald-900/15 dark:border-slate-700"
                    }`}
                  >
                    {/* Header: Rank Badge & Dealer Name */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold mb-1.5 ${
                            rank === 1
                              ? "bg-[#174D35] text-[#E7A83E]"
                              : "bg-[#E8F3EA] text-[#174D35]"
                          }`}
                        >
                          <Store className="w-3.5 h-3.5" />
                          <span>{rank === 1 ? t("sellBestBadgeNum1") : `#${rank}`}</span>
                        </span>
                        <h3 className="text-lg sm:text-xl font-extrabold text-[#1D2B24] dark:text-white truncate">
                          {b.business_name}
                        </h3>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-2xl sm:text-3xl font-extrabold text-[#174D35] dark:text-emerald-200 leading-none">
                          {formatPerKg(priceKg, language, { isPerKg: true })}
                        </p>
                      </div>
                    </div>

                    {/* LOCATION + Directions link */}
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#F6F8F5] dark:bg-slate-800/70">
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#1D2B24] dark:text-white truncate">
                          {localizeMandiName(b.mandi_name, language)}
                          {b.mandi_district ? ` • ${localizeDistrict(b.mandi_district, language)}` : ""}
                        </p>
                        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {t("kmAway", { km: b.distance_km })}
                        </p>
                      </div>
                      {b.mandi_latitude !== null && b.mandi_longitude !== null && (
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${b.mandi_latitude},${b.mandi_longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-[#174D35]/20 text-[#174D35] dark:text-emerald-200 text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-[#E8F3EA] shrink-0"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          <span>{t("directionsLabel")}</span>
                        </a>
                      )}
                    </div>

                    {/* Total Money + Min Grade + Valid Until */}
                    <div className="grid grid-cols-3 gap-2 text-center bg-[#E8F3EA]/70 dark:bg-emerald-950/40 p-3 rounded-2xl">
                      <div>
                        <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          {t("sellTotalForKg", { kg: quantityKg })}
                        </span>
                        <span className="block text-base sm:text-lg font-extrabold text-[#174D35] dark:text-emerald-200">
                          {formatINR(totalAmount)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          {t("sellMinGradeLabel")}
                        </span>
                        <span className="block text-sm font-extrabold text-[#1D2B24] dark:text-white">
                          {b.grade || "ANY"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          {t("sellValidUntilLabel")}
                        </span>
                        <span className="block text-xs font-bold text-[#1D2B24] dark:text-white">
                          {formatDate(b.valid_until, language)}
                        </span>
                      </div>
                    </div>

                    {/* CONTACT (Privacy rule: phone hidden until accepted) */}
                    {isAccepted && b.dealer_phone ? (
                      <div className="p-3.5 rounded-2xl bg-[#E8F3EA] dark:bg-emerald-950/60 border border-[#238653] space-y-2.5">
                        {b.token_no && (
                          <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#174D35] dark:text-emerald-200">
                            <Ticket className="w-4 h-4 shrink-0" />
                            <span>
                              {t("homeTokenFormat", {
                                mandi: localizeMandiName(b.mandi_name, language),
                                date: formatDate(b.slot_date, language),
                                slot: b.slot_label || t("homeTokenNoSlot"),
                                token: b.token_no,
                              })}
                            </span>
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-2">
                          <a
                            href={`tel:${b.dealer_phone}`}
                            className="min-h-[52px] rounded-xl bg-[#174D35] text-white font-extrabold text-sm flex items-center justify-center gap-1.5 hover:bg-[#238653]"
                          >
                            <PhoneCall className="w-4 h-4" />
                            <span>{t("callDealer")}</span>
                          </a>
                          <a
                            href={`https://wa.me/${toWhatsAppNumber(b.dealer_phone)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[52px] rounded-xl bg-[#25D366] text-white font-extrabold text-sm flex items-center justify-center gap-1.5 hover:bg-emerald-600"
                          >
                            <MessageSquare className="w-4 h-4" />
                            <span>{t("whatsappDealer")}</span>
                          </a>
                        </div>
                      </div>
                    ) : (
                      <div className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 shrink-0 text-[#174D35] dark:text-emerald-300" />
                        <span>{t("sellPhoneLockedNote")}</span>
                      </div>
                    )}

                    {/* REQUEST Button */}
                    <button
                      type="button"
                      disabled={isSent || isBusy}
                      onClick={() => handleSendToDealer(b)}
                      className={`w-full min-h-[60px] rounded-2xl font-extrabold text-base flex items-center justify-center gap-2 transition-colors ${
                        isSent
                          ? "bg-[#E8F3EA] text-[#174D35] border-2 border-[#238653]/30 cursor-not-allowed"
                          : "bg-[#238653] text-white hover:bg-[#174D35] shadow-sm"
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : isSent ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <Send className="w-5 h-5" />
                      )}
                      <span>{isSent ? t("sellRequestSentBtn") : t("sellSendRequestBtn")}</span>
                    </button>
                  </Card>
                );
              })}

              {Object.keys(sentBidIds).length > 0 && (
                <button
                  type="button"
                  onClick={() => navigate("/farmer")}
                  className="w-full min-h-[56px] rounded-2xl bg-[#174D35] text-white font-extrabold text-base hover:bg-[#238653]"
                >
                  {t("sellBackToHome")}
                </button>
              )}

              {totalMatches > sortedBuyers.length && (
                <div className="text-center">
                  <Link
                    to={`/farmer/best-buyers?stock_id=${createdStockId}`}
                    className="text-xs font-bold text-[#174D35] dark:text-emerald-300 underline"
                  >
                    {t("sellSeeOtherBuyers")} →
                  </Link>
                </div>
              )}
            </div>
          ) : matchLoaded ? (
            <Card className="p-6 text-center space-y-4">
              <p className="text-lg font-extrabold text-[#174D35] dark:text-emerald-200">
                {t("sellNoBuyerToday")}
              </p>
              <Link
                to="/farmer/prices"
                className="w-full min-h-[60px] rounded-2xl bg-[#E7A83E] text-[#1D2B24] font-extrabold text-base flex items-center justify-center gap-2 hover:bg-amber-400"
              >
                <TrendingUp className="w-5 h-5" />
                <span>{t("sellCheckPrices")}</span>
              </Link>
            </Card>
          ) : null}
        </div>
      )}
    </div>
  );
}
