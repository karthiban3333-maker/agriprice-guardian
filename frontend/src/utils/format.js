import { normalizeLang, translateApiError } from "./i18n";

export const DISTRICT_COORDS = {
  Coimbatore: { lat: 11.0168, lng: 76.9558 },
  Pollachi: { lat: 10.6589, lng: 77.0082 },
  Mettupalayam: { lat: 11.2997, lng: 76.935 },
  Kinathukadavu: { lat: 10.8226, lng: 77.0185 },
  Tiruppur: { lat: 11.1085, lng: 77.3411 },
  Udumalpet: { lat: 10.5881, lng: 77.2478 },
  Erode: { lat: 11.341, lng: 77.7172 },
  Dindigul: { lat: 10.3673, lng: 77.9803 },
};

export function formatINR(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(val));
}

export function formatDate(dateStr, lang) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const activeLang =
    lang ||
    (typeof window !== "undefined" && window.localStorage?.getItem("apg_lang")) ||
    "ta";
  return d.toLocaleDateString(normalizeLang(activeLang) === "en" ? "en-IN" : "ta-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function toWhatsAppNumber(phone) {
  const digits = String(phone || "").replace(/\D+/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function getErrorMessage(err, fallbackLang) {
  const activeLang =
    fallbackLang === "ta" || fallbackLang === "en"
      ? fallbackLang
      : (typeof window !== "undefined" && window.localStorage?.getItem("apg_lang")) || "ta";
  return translateApiError(err, activeLang);
}
