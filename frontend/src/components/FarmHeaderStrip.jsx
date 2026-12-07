import React, { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { FARM_HEADER_PHOTOS } from "../utils/farmPhotos";
import { usePreferences } from "../context/PreferencesContext";
import { useOffline } from "../context/OfflineContext";
import SpeakButton from "./SpeakButton";

export function InlineFarmSceneSvg() {
  return (
    <svg
      viewBox="0 0 1200 420"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="apgSkyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1D5E40" />
          <stop offset="55%" stopColor="#26734D" />
          <stop offset="100%" stopColor="#174D35" />
        </linearGradient>
        <radialGradient id="apgSunGlow" cx="76%" cy="34%" r="28%">
          <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.95" />
          <stop offset="40%" stopColor="#E7A83E" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#E7A83E" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="1200" height="420" fill="url(#apgSkyGrad)" />
      <rect width="1200" height="420" fill="url(#apgSunGlow)" />

      {/* Rising sun */}
      <circle cx="912" cy="142" r="46" fill="#E7A83E" opacity="0.92" />

      {/* Distant hills */}
      <path
        d="M0 245 Q190 165 390 230 T780 215 T1200 225 L1200 420 L0 420 Z"
        fill="#154731"
        opacity="0.85"
      />
      <path
        d="M0 280 Q240 225 510 265 T1010 250 L1200 265 L1200 420 L0 420 Z"
        fill="#1D6342"
      />

      {/* Paddy terrace rows */}
      <path
        d="M0 322 Q360 296 720 318 T1200 306 L1200 420 L0 420 Z"
        fill="#238653"
        opacity="0.82"
      />
      <path
        d="M0 362 Q380 340 760 360 T1200 348 L1200 420 L0 420 Z"
        fill="#14442E"
        opacity="0.9"
      />
      <line x1="0" y1="340" x2="1200" y2="332" stroke="#A7F3D0" strokeOpacity="0.2" strokeWidth="2" />
      <line x1="0" y1="382" x2="1200" y2="374" stroke="#A7F3D0" strokeOpacity="0.2" strokeWidth="2" />

      {/* Coconut tree silhouette on the right */}
      <g transform="translate(1035, 95)" fill="#0F3524" opacity="0.9">
        <path d="M26 245 Q34 155 18 65 L32 65 Q48 155 44 245 Z" />
        <path d="M25 68 Q-18 42 -54 78 Q-12 65 25 74 Z" />
        <path d="M25 68 Q-8 16 -36 12 Q4 32 25 68 Z" />
        <path d="M26 68 Q56 12 96 22 Q64 42 26 68 Z" />
        <path d="M28 70 Q76 48 112 86 Q72 72 28 76 Z" />
        <path d="M24 72 Q10 105 -12 126 Q18 98 28 76 Z" />
      </g>
    </svg>
  );
}

export default function FarmHeaderStrip({
  photoKey = "home",
  title,
  subtitle,
  speakText,
  showBack = true,
  backTo,
  rightActions = null,
  children = null,
}) {
  const navigate = useNavigate();
  const { language, t } = usePreferences();
  const { isOnline } = useOffline();
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  const photo = FARM_HEADER_PHOTOS[photoKey] || FARM_HEADER_PHOTOS.home;
  const alt = language === "en" ? photo.altEn : photo.altTa;

  const handleBack = () => {
    if (backTo) navigate(backTo);
    else navigate(-1);
  };

  return (
    <section className="relative overflow-hidden rounded-3xl text-white shadow-sm border border-emerald-950/15 dark:border-emerald-200/10 min-h-[136px]">
      {/* 1. Inline SVG farm scene fallback (sunrise, hills, paddy rows, coconut tree) */}
      <InlineFarmSceneSvg />

      {/* 2. Tiny blurred WebP placeholder while full photo loads */}
      {isOnline && !errored && photo.blurDataUrl && !loaded && (
        <img
          src={photo.blurDataUrl}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover scale-110 blur-md opacity-70 pointer-events-none"
        />
      )}

      {/* 3. Lazy-loaded 1200px WebP farming photo */}
      {isOnline && !errored && (
        <img
          src={photo.src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setErrored(true)}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 pointer-events-none ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
        />
      )}

      {/* 4. ~55% dark-green gradient overlay (darker in dark mode) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-br from-[#174D35]/60 via-[#174D35]/55 to-[#0D3122]/75 dark:from-[#081F15]/80 dark:via-[#0B291C]/75 dark:to-[#04120C]/90"
      />

      {/* 5. Crisp white foreground text & controls */}
      <div className="relative z-10 p-4 sm:p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            {showBack && (
              <button
                type="button"
                onClick={handleBack}
                aria-label={t("back")}
                className="min-w-[44px] min-h-[44px] rounded-2xl bg-black/25 hover:bg-black/40 border border-white/25 text-white flex items-center justify-center shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold leading-tight text-white drop-shadow-sm break-words">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs sm:text-sm font-medium text-emerald-50/95 mt-0.5 drop-shadow-sm">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {rightActions}
            {speakText && <SpeakButton text={speakText} variant="overlay" size="md" />}
          </div>
        </div>

        {children}
      </div>
    </section>
  );
}
