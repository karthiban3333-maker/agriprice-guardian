import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Volume2, Mic, MicOff, ArrowLeft, ArrowRight, CheckCircle2, Home, RefreshCw, Store } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import SaveAccountModal from "../../components/SaveAccountModal";
import {
  getCropEmoji,
  toPerKg,
  speakAloud,
  friendlyErrorMessage,
  parseVoiceCrop,
  parseVoiceQuantityKg,
  parseVoiceGrade,
} from "../../utils/farmerHelpers";

const QUICK_QUANTITIES = [100, 250, 500, 1000, 2000];
const GRADES = [
  { id: "A", emoji: "🌟", ta: "சிறந்தது", en: "Best (A)" },
  { id: "B", emoji: "👍", ta: "நல்லது", en: "Good (B)" },
  { id: "C", emoji: "🙂", ta: "சாதாரணம்", en: "Normal (C)" },
];

export default function FarmerSellWizardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const lang = user?.preferred_language || localStorage.getItem("apg_lang") || "ta";

  const [step, setStep] = useState(1); // 1: crop, 2: qty, 3: quality, 4: result
  const [crops, setCrops] = useState([]);
  const [selectedCrop, setSelectedCrop] = useState(null);
  const [quantityKg, setQuantityKg] = useState(500);
  const [grade, setGrade] = useState("B");

  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  const [stockId, setStockId] = useState("");
  const [bestBuyer, setBestBuyer] = useState(null);
  const [interestSent, setInterestSent] = useState(false);
  const [sendingInterest, setSendingInterest] = useState(false);

  const [showSignupModal, setShowSignupModal] = useState(false);
  const pendingGradeRef = useRef("B");

  // Voice answer recognition (ta-IN / en-IN)
  const SpeechRecognition =
    typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const speechSupported = Boolean(SpeechRecognition);
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);

  const loadCrops = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/crops");
      setCrops(res.data || []);
    } catch {
      setError(friendlyErrorMessage(lang));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCrops();
  }, []);

  const currentQuestion = () => {
    if (step === 1) return lang === "ta" ? "என்ன பயிர் விற்க வேண்டும்?" : "Which crop do you want to sell?";
    if (step === 2) return lang === "ta" ? "எவ்வளவு கிலோ?" : "How many kg?";
    if (step === 3) return lang === "ta" ? "பயிரின் தரம் எப்படி?" : "How is the crop quality?";
    return lang === "ta" ? "சிறந்த வாங்குபவர்" : "Best Buyer Match";
  };

  const handleBackStep = () => {
    if (step > 1 && !interestSent) {
      setStep((s) => s - 1);
      setError("");
    } else {
      navigate("/farmer");
    }
  };

  const runMatchSearch = async (chosenGrade) => {
    const finalGrade = chosenGrade || grade;
    if (!selectedCrop) return;
    setSearching(true);
    setError("");
    setStep(4);
    try {
      const stRes = await api.post("/api/stock", {
        crop_id: selectedCrop.id,
        quantity_kg: Number(quantityKg),
        grade: finalGrade,
      });
      const createdStockId = stRes.data.id;
      setStockId(createdStockId);

      const mRes = await api.get("/api/matching/best-buyers", { params: { stock_id: createdStockId } });
      const list = mRes.data?.buyers || [];
      setBestBuyer(list[0] || null);
    } catch {
      setError(friendlyErrorMessage(lang));
    } finally {
      setSearching(false);
    }
  };

  const handleSelectQualityAndSearch = (chosenGrade) => {
    setGrade(chosenGrade);
    pendingGradeRef.current = chosenGrade;
    if (user?.is_guest) {
      setShowSignupModal(true);
      return;
    }
    runMatchSearch(chosenGrade);
  };

  const handleConfirmSell = async () => {
    if (!stockId || !bestBuyer) return;
    setSendingInterest(true);
    setError("");
    try {
      await api.post("/api/farmer/interests", {
        farmer_stock_id: stockId,
        bid_id: bestBuyer.bid_id,
      });
      setInterestSent(true);
      speakAloud(lang === "ta" ? "வியாபாரிக்கு அனுப்பப்பட்டது!" : "Sent to buyer!", lang);
    } catch {
      setError(friendlyErrorMessage(lang));
    } finally {
      setSendingInterest(false);
    }
  };

  const handleMicAnswer = () => {
    if (!speechSupported) return;
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = lang === "ta" ? "ta-IN" : "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (!transcript) return;
      if (step === 1) {
        const matched = parseVoiceCrop(transcript, crops);
        if (matched) {
          setSelectedCrop(matched);
          setStep(2);
        } else {
          showToast(lang === "ta" ? `"${transcript}" புரியவில்லை. பொத்தானை அழுத்தவும்.` : `Could not match "${transcript}". Tap a crop.`);
        }
      } else if (step === 2) {
        const parsedKg = parseVoiceQuantityKg(transcript);
        if (parsedKg) {
          setQuantityKg(parsedKg);
        } else {
          showToast(lang === "ta" ? `"${transcript}" கிலோ புரியவில்லை.` : `Could not parse quantity "${transcript}".`);
        }
      } else if (step === 3) {
        const g = parseVoiceGrade(transcript);
        if (g) {
          handleSelectQualityAndSearch(g);
        }
      }
    };
    recRef.current = rec;
    rec.start();
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse" aria-busy="true">
        <div className="h-14 rounded-2xl bg-slate-200/70" />
        <div className="grid grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-3xl bg-slate-200/70" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-xl mx-auto">
      <SaveAccountModal
        open={showSignupModal}
        onClose={() => setShowSignupModal(false)}
        onSaved={() => runMatchSearch(pendingGradeRef.current)}
      />

      {/* Stepper Bar + Back + 🔊 */}
      <div className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 rounded-3xl p-3.5 border border-emerald-900/10 shadow-sm">
        <button
          type="button"
          onClick={handleBackStep}
          className="min-h-[48px] px-4 rounded-2xl bg-[#F6F8F5] text-[#174D35] font-extrabold text-sm flex items-center gap-1.5"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>{lang === "ta" ? "பின்" : "Back"}</span>
        </button>

        <span className="px-3.5 py-1.5 rounded-full bg-[#E8F3EA] text-[#174D35] text-sm font-extrabold">
          {step} / 4
        </span>

        <button
          type="button"
          onClick={() => speakAloud(currentQuestion(), lang)}
          aria-label="Read question aloud"
          className="w-12 h-12 rounded-full bg-[#E8F3EA] text-[#174D35] flex items-center justify-center"
        >
          <Volume2 className="w-6 h-6" />
        </button>
      </div>

      {/* Question + Voice Input */}
      <div className="text-center space-y-3">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#174D35] dark:text-emerald-300">
          {currentQuestion()}
        </h1>
        {step < 4 && speechSupported && (
          <button
            type="button"
            onClick={handleMicAnswer}
            className={`inline-flex items-center gap-2 min-h-[52px] px-5 rounded-full font-extrabold text-sm shadow-sm ${
              listening
                ? "bg-red-600 text-white"
                : "bg-[#E7A83E] text-[#1D2B24] hover:bg-amber-400"
            }`}
          >
            {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            <span>
              {listening
                ? lang === "ta"
                  ? "கேட்கிறது..."
                  : "Listening..."
                : lang === "ta"
                ? "பேசி சொல்லுங்கள்"
                : "Answer by Voice"}
            </span>
          </button>
        )}
      </div>

      {error && (
        <div className="bg-white rounded-3xl p-6 text-center border border-red-200 space-y-3">
          <p className="text-base font-extrabold text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => (step === 1 ? loadCrops() : runMatchSearch(grade))}
            className="inline-flex items-center gap-2 min-h-[52px] px-6 rounded-2xl bg-[#174D35] text-white font-extrabold text-sm"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{lang === "ta" ? "மீண்டும் முயற்சி" : "Try Again"}</span>
          </button>
        </div>
      )}

      {/* STEP 1: CROP EMOJI GRID */}
      {step === 1 && !error && (
        <div className="grid grid-cols-2 gap-3.5">
          {crops.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setSelectedCrop(c);
                setStep(2);
              }}
              className="min-h-[104px] p-4 rounded-3xl bg-white dark:bg-slate-900 border-2 border-emerald-900/10 hover:border-[#238653] hover:bg-[#E8F3EA]/50 shadow-sm flex flex-col items-center justify-center gap-2 transition-colors"
            >
              <span className="text-4xl">{getCropEmoji(c.name)}</span>
              <span className="text-base sm:text-lg font-extrabold text-[#1D2B24] dark:text-white text-center">
                {lang === "ta" ? c.name_ta || c.name : c.name}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* STEP 2: QUANTITY (+/- 50 AND QUICK PICKS) */}
      {step === 2 && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-emerald-900/10 shadow-sm space-y-6">
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => setQuantityKg((q) => Math.max(50, q - 50))}
              className="w-16 h-16 rounded-full bg-[#E8F3EA] text-[#174D35] text-2xl font-extrabold hover:bg-[#d5ebd9] flex items-center justify-center"
            >
              -50
            </button>
            <div className="text-center min-w-[130px]">
              <span className="text-4xl sm:text-5xl font-extrabold text-[#174D35] block">{quantityKg}</span>
              <span className="text-sm font-bold text-slate-500">{lang === "ta" ? "கிலோ" : "kg"}</span>
            </div>
            <button
              type="button"
              onClick={() => setQuantityKg((q) => q + 50)}
              className="w-16 h-16 rounded-full bg-[#E8F3EA] text-[#174D35] text-2xl font-extrabold hover:bg-[#d5ebd9] flex items-center justify-center"
            >
              +50
            </button>
          </div>

          <div className="flex flex-wrap justify-center gap-2.5">
            {QUICK_QUANTITIES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setQuantityKg(q);
                  setStep(3);
                }}
                className={`min-h-[56px] px-5 rounded-2xl text-base font-extrabold border-2 transition-colors ${
                  quantityKg === q
                    ? "bg-[#174D35] text-white border-[#174D35]"
                    : "bg-[#F6F8F5] text-[#1D2B24] border-slate-200 hover:border-[#238653]"
                }`}
              >
                {q} {lang === "ta" ? "கிலோ" : "kg"}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setStep(3)}
            className="w-full min-h-[64px] rounded-2xl bg-[#238653] text-white font-extrabold text-lg hover:bg-[#174D35] flex items-center justify-center gap-2"
          >
            <span>{lang === "ta" ? "அடுத்து" : "Next"}</span>
            <ArrowRight className="w-6 h-6" />
          </button>
        </div>
      )}

      {/* STEP 3: QUALITY PICKER */}
      {step === 3 && (
        <div className="space-y-3.5">
          {GRADES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => handleSelectQualityAndSearch(g.id)}
              className={`w-full min-h-[82px] px-6 py-4 rounded-3xl border-2 flex items-center justify-between gap-3 text-left transition-colors shadow-sm ${
                grade === g.id
                  ? "bg-[#E8F3EA] border-[#238653] text-[#174D35]"
                  : "bg-white border-emerald-900/10 text-[#1D2B24] hover:border-[#238653]"
              }`}
            >
              <div className="flex items-center gap-4">
                <span className="text-4xl">{g.emoji}</span>
                <span className="text-xl font-extrabold">{lang === "ta" ? g.ta : g.en}</span>
              </div>
              <ArrowRight className="w-6 h-6 shrink-0" />
            </button>
          ))}
        </div>
      )}

      {/* STEP 4: SINGLE BEST BUYER OR EMPTY */}
      {step === 4 && !error && (
        <>
          {searching ? (
            <div className="bg-white rounded-3xl p-8 text-center space-y-3 animate-pulse">
              <div className="h-12 w-12 rounded-full bg-emerald-200 mx-auto" />
              <p className="text-lg font-extrabold text-[#174D35]">
                {lang === "ta" ? "சிறந்த வாங்குபவரை தேடுகிறோம்..." : "Finding best buyer..."}
              </p>
            </div>
          ) : interestSent ? (
            <div className="bg-white rounded-3xl p-8 text-center border-2 border-[#238653] space-y-5 shadow-md">
              <CheckCircle2 className="w-16 h-16 text-[#238653] mx-auto" />
              <h2 className="text-2xl font-extrabold text-[#174D35]">
                {lang === "ta" ? "வியாபாரிக்கு அனுப்பப்பட்டது!" : "Sent to Buyer!"}
              </h2>
              <p className="text-sm text-slate-600">
                {lang === "ta"
                  ? "வியாபாரி ஏற்றவுடன் டோக்கன் மற்றும் நேரம் முகப்பில் தோன்றும்."
                  : "Once the dealer accepts, your mandi token and time slot will appear on Home."}
              </p>
              <Link
                to="/farmer"
                className="inline-flex items-center justify-center gap-2 w-full min-h-[64px] rounded-2xl bg-[#174D35] text-white font-extrabold text-lg"
              >
                <Home className="w-6 h-6" />
                <span>{lang === "ta" ? "முகப்புக்கு செல்" : "Go Home"}</span>
              </Link>
            </div>
          ) : !bestBuyer ? (
            <div className="bg-white rounded-3xl p-8 text-center border border-amber-200 space-y-5 shadow-sm">
              <Store className="w-14 h-14 text-[#E7A83E] mx-auto" />
              <h2 className="text-xl font-extrabold text-[#1D2B24]">
                {lang === "ta" ? "இன்று வாங்குபவர் இல்லை, நாளை பாருங்கள்" : "No buyers available today, check tomorrow"}
              </h2>
              <Link
                to="/farmer/prices"
                className="inline-flex items-center justify-center gap-2 w-full min-h-[60px] rounded-2xl bg-[#238653] text-white font-extrabold text-base"
              >
                <span>{lang === "ta" ? "இன்றைய விலை பார்" : "View Today's Prices"}</span>
              </Link>
            </div>
          ) : (
            <div className="bg-white rounded-3xl p-6 border-2 border-[#238653] shadow-md space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-[#174D35]">{bestBuyer.business_name}</h2>
                  <p className="text-sm font-semibold text-slate-500">
                    {bestBuyer.mandi_name} ({bestBuyer.distance_km} km)
                  </p>
                </div>
                {bestBuyer.is_demo && (
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                    Demo
                  </span>
                )}
              </div>

              <div className="p-5 rounded-2xl bg-[#E8F3EA] text-center space-y-2">
                <p className="text-4xl sm:text-5xl font-extrabold text-[#174D35]">
                  ₹{toPerKg(bestBuyer.price_per_quintal)} {lang === "ta" ? "/கிலோ" : "/kg"}
                </p>
                <p className="text-base sm:text-lg font-extrabold text-[#238653]">
                  {lang === "ta"
                    ? `${quantityKg} கிலோவுக்கு உங்களுக்கு கிடைக்கும் ₹${Math.round(bestBuyer.estimated_net_return).toLocaleString("en-IN")}`
                    : `For ${quantityKg} kg you get ₹${Math.round(bestBuyer.estimated_net_return).toLocaleString("en-IN")}`}
                </p>
              </div>

              <button
                type="button"
                disabled={sendingInterest}
                onClick={handleConfirmSell}
                className="w-full min-h-[72px] rounded-2xl bg-[#238653] hover:bg-[#174D35] text-white font-extrabold text-xl shadow-lg flex items-center justify-center gap-2"
              >
                <span>
                  {sendingInterest
                    ? lang === "ta"
                      ? "அனுப்புகிறது..."
                      : "Sending..."
                    : lang === "ta"
                    ? "இவருக்கு விற்கிறேன்"
                    : "Sell to This Buyer"}
                </span>
              </button>

              <div className="text-center">
                <Link
                  to={`/farmer/best-buyers?stock_id=${stockId}`}
                  className="text-xs font-bold text-[#174D35] underline"
                >
                  {lang === "ta" ? "மற்ற வாங்குபவர்களைப் பார்" : "View other buyers"}
                </Link>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
