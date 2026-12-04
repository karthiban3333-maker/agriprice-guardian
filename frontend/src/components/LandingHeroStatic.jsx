import React from "react";
import { Sprout, MapPin, TrendingUp, ShieldCheck } from "lucide-react";

export default function LandingHeroStatic() {
  return (
    <div
      className="relative w-full h-[320px] sm:h-[340px] rounded-2xl bg-[#123D2A] border border-white/15 p-5 flex flex-col justify-between overflow-hidden"
      role="img"
      aria-label="Stylized agricultural terrain and decision intelligence cards"
    >
      <svg
        viewBox="0 0 480 220"
        className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0 165 Q 120 120 240 155 T 480 140 L 480 220 L 0 220 Z" fill="#238653" />
        <path d="M0 185 Q 160 150 320 180 T 480 170 L 480 220 L 0 220 Z" fill="#E8F3EA" opacity="0.25" />
        <circle cx="95" cy="85" r="14" fill="#E7A83E" opacity="0.85" />
        <circle cx="235" cy="65" r="18" fill="#E7A83E" opacity="0.7" />
        <circle cx="375" cy="92" r="12" fill="#E8F3EA" opacity="0.75" />
      </svg>

      <div className="relative z-10 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#E7A83E]">
          Decision Intelligence — Not Just Raw Price Tables
        </span>
        <Sprout className="w-5 h-5 text-[#E7A83E]" />
      </div>

      <div className="relative z-10 grid grid-cols-2 gap-3">
        {[
          { icon: ShieldCheck, title: "Sell-or-Hold Advisor", desc: "Net return minus spoilage & weather." },
          { icon: MapPin, title: "3D & 2D Mandi Map", desc: "Straight-line Haversine distance." },
          { icon: TrendingUp, title: "AI Price Forecasting", desc: "RandomForest + baseline fallback." },
          { icon: Sprout, title: "Tamil Voice & Offline", desc: "ta-IN queries & cached PWA." },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="bg-[#174D35]/90 rounded-xl p-3 border border-white/10">
              <Icon className="w-4 h-4 text-[#E7A83E] mb-1" />
              <p className="font-semibold text-xs text-white">{card.title}</p>
              <p className="text-[11px] text-emerald-100/80 mt-0.5">{card.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
