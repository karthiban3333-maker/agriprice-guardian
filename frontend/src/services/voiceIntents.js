import api from "./api.js";

const CROP_ALIASES = [
  { canonical: "Tomato", ta: "தக்காளி", keywords: ["tomato", "tomatoes", "தக்காளி"] },
  { canonical: "Onion", ta: "வெங்காயம்", keywords: ["onion", "onions", "shallot", "வெங்காயம்", "சின்ன வெங்காயம்"] },
  { canonical: "Banana", ta: "வாழை", keywords: ["banana", "bananas", "வாழை", "வாழைப்பழம்"] },
  { canonical: "Paddy", ta: "நெல்", keywords: ["paddy", "rice", "dhan", "நெல்", "அரிசி"] },
];

export const EXAMPLE_VOICE_PHRASES = [
  { lang: "en", text: "Today tomato price" },
  { lang: "ta", text: "இன்று தக்காளி விலை" },
  { lang: "en", text: "Where to sell onion" },
  { lang: "ta", text: "வெங்காயம் எங்கே விற்றால் லாபம்" },
  { lang: "en", text: "Sell or hold tomato" },
  { lang: "en", text: "Open notifications" },
];

export function detectCropFromText(rawText) {
  const text = (rawText || "").toLowerCase();
  for (const item of CROP_ALIASES) {
    if (item.keywords.some((kw) => text.includes(kw.toLowerCase()))) {
      return item;
    }
  }
  return null;
}

export function parseVoiceIntent(rawText) {
  const text = (rawText || "").trim().toLowerCase();
  if (!text) return { intent: "UNKNOWN", crop: null };

  const isTamil = /[\u0B80-\u0BFF]/.test(rawText);
  const crop = detectCropFromText(rawText);

  if (
    text.includes("notification") ||
    text.includes("alert") ||
    text.includes("அறிவிப்பு") ||
    text.includes("எச்சரிக்கை")
  ) {
    return {
      intent: text.includes("alert") || text.includes("எச்சரிக்கை") ? "OPEN_ALERTS" : "OPEN_NOTIFICATIONS",
      crop,
      lang: isTamil ? "ta" : "en",
    };
  }

  if (
    text.includes("sell or hold") ||
    text.includes("hold") ||
    text.includes("advisor") ||
    text.includes("விற்கலாமா") ||
    text.includes("காத்திருக்கலாமா") ||
    text.includes("சேமிக்கலாமா") ||
    text.includes("ஆலோசனை")
  ) {
    return { intent: "SELL_OR_HOLD", crop, lang: isTamil ? "ta" : "en" };
  }

  if (
    text.includes("where to sell") ||
    text.includes("best market") ||
    text.includes("best mandi") ||
    text.includes("profit") ||
    text.includes("எங்கே விற்") ||
    text.includes("எந்த சந்தை") ||
    text.includes("லாபம்")
  ) {
    return { intent: "BEST_MARKET", crop, lang: isTamil ? "ta" : "en" };
  }

  if (
    text.includes("price") ||
    text.includes("rate") ||
    text.includes("விலை") ||
    crop !== null
  ) {
    return { intent: "PRICE_LOOKUP", crop, lang: isTamil ? "ta" : "en" };
  }

  return { intent: "UNKNOWN", crop: null, lang: isTamil ? "ta" : "en" };
}

export async function executeVoiceQuery(rawText, userCoords = {}, preferredLang = "en") {
  const parsed = parseVoiceIntent(rawText);
  const replyLang = parsed.lang || preferredLang || "en";

  if (parsed.intent === "UNKNOWN") {
    return {
      ok: false,
      replyLang,
      replyText:
        replyLang === "ta"
          ? "புரியவில்லை. கீழே உள்ள எடுத்துக்காட்டு வாக்கியங்களை முயற்சிக்கவும்."
          : "I did not understand. Try one of the example phrases below.",
      navigateTo: null,
    };
  }

  if (parsed.intent === "OPEN_ALERTS" || parsed.intent === "OPEN_NOTIFICATIONS") {
    const res = await api.get("/api/notifications");
    const unread = res.data.filter((n) => n.status === "unread").length;
    const targetRoute = parsed.intent === "OPEN_ALERTS" ? "/farmer/alerts" : "/farmer/notifications";
    const replyText =
      replyLang === "ta"
        ? `உங்களிடம் ${unread} படிக்காத அறிவிப்புகள் உள்ளன. பக்கத்தை திறக்கிறேன்.`
        : `You have ${unread} unread notification(s). Opening your ${parsed.intent === "OPEN_ALERTS" ? "alerts" : "notifications"} page.`;
    return { ok: true, replyLang, replyText, navigateTo: targetRoute };
  }

  // Crop-based intents need a crop record from existing /api/crops
  const cropsRes = await api.get("/api/crops");
  const crops = cropsRes.data || [];
  let cropObj = null;
  if (parsed.crop) {
    cropObj = crops.find((c) => c.name.toLowerCase() === parsed.crop.canonical.toLowerCase());
  }
  if (!cropObj) {
    return {
      ok: false,
      replyLang,
      replyText:
        replyLang === "ta"
          ? "பயிர் பெயரை அடையாளம் காண முடியவில்லை (தக்காளி, வெங்காயம், வாழை, நெல் எனக் கேட்கவும்)."
          : "I did not understand which crop you asked about. Please mention Tomato, Onion, Banana, or Paddy.",
      navigateTo: null,
    };
  }

  if (parsed.intent === "PRICE_LOOKUP") {
    const pRes = await api.get("/api/prices/latest", { params: { crop_id: cropObj.id, limit: 5 } });
    const rows = pRes.data || [];
    if (rows.length === 0) {
      return {
        ok: false,
        replyLang,
        replyText:
          replyLang === "ta"
            ? `${cropObj.name_ta || cropObj.name} பயிருக்கு சரிபார்க்கப்பட்ட விலை தரவு இல்லை.`
            : `No verified market price data is currently available for ${cropObj.name}.`,
        navigateTo: "/farmer/prices",
      };
    }
    const top = rows[0];
    const replyText =
      replyLang === "ta"
        ? `${cropObj.name_ta || cropObj.name} சமீபத்திய விலை ${top.mandi_name_ta || top.mandi_name}-ல் குவிண்டால் ₹${Math.round(
            top.modal_price
          )} (${top.price_date}, ${top.data_category} தரவு).`
        : `Latest ${cropObj.name} modal price is ₹${Math.round(top.modal_price)} per quintal at ${top.mandi_name} (${top.price_date}, ${top.source}).`;
    return { ok: true, replyLang, replyText, navigateTo: "/farmer/prices", data: top };
  }

  if (parsed.intent === "BEST_MARKET") {
    const cmpRes = await api.get("/api/prices/compare", {
      params: {
        crop_id: cropObj.id,
        quantity: 10,
        farmer_lat: userCoords.lat || 11.0168,
        farmer_lng: userCoords.lng || 76.9558,
      },
    });
    const markets = cmpRes.data?.markets || [];
    if (markets.length === 0) {
      return {
        ok: false,
        replyLang,
        replyText:
          replyLang === "ta"
            ? `${cropObj.name_ta || cropObj.name} ஒப்பீட்டுக்கு சந்தை தரவு இல்லை.`
            : `No comparable mandi prices found for ${cropObj.name}.`,
        navigateTo: "/farmer/compare",
      };
    }
    const best = markets[0];
    const replyText =
      replyLang === "ta"
        ? `${cropObj.name_ta || cropObj.name} விற்க சிறந்த சந்தை ${best.mandi_name}. மதிப்பிடப்பட்ட நிகர லாபம் குவிண்டால் ₹${Math.round(
            best.net_return_per_quintal
          )} (சந்தை விலை ₹${Math.round(best.modal_price)}).`
        : `Best estimated net-return market for ${cropObj.name} is ${best.mandi_name} at ₹${Math.round(
            best.net_return_per_quintal
          )} net per quintal (modal ₹${Math.round(best.modal_price)}/qtl, ~${best.straight_line_distance_km} km away).`;
    return { ok: true, replyLang, replyText, navigateTo: "/farmer/compare", data: best };
  }

  if (parsed.intent === "SELL_OR_HOLD") {
    const advRes = await api.post("/api/advisor/recommend", {
      crop_id: cropObj.id,
      quantity_quintals: 15,
      storage_cost_per_quintal_per_day: 5,
    });
    const adv = advRes.data;
    if (!adv.has_recommendation) {
      return {
        ok: false,
        replyLang,
        replyText: adv.warning || "Insufficient data for a recommendation.",
        navigateTo: "/farmer/advisor",
      };
    }
    const label = replyLang === "ta" && adv.verdict_label_ta ? adv.verdict_label_ta : adv.verdict_label;
    const replyText =
      replyLang === "ta"
        ? `${cropObj.name_ta || cropObj.name} ஆலோசனை: ${label}. மதிப்பிடப்பட்ட நிகர வருமானம் ₹${Math.round(
            adv.expected_net_return
          )}.`
        : `${cropObj.name} Advisor: ${label}. Estimated net return is ₹${Math.round(
            adv.expected_net_return
          )} (${adv.confidence} confidence).`;
    return { ok: true, replyLang, replyText, navigateTo: "/farmer/advisor", data: adv };
  }

  return { ok: false, replyLang, replyText: "I did not understand.", navigateTo: null };
}
