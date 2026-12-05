import React from "react";
import { Share2 } from "lucide-react";

export default function WhatsAppShareButton({
  label = "Share on WhatsApp",
  message,
  className = "",
}) {
  const shareUrl = typeof window !== "undefined" ? window.location.origin : "https://agriprice.in";
  const text =
    message ||
    `AgriPrice Guardian — இன்றைய மண்டி விலை & லாப ஆலோசனை / Mandi prices & Sell-or-Hold Advisor: ${shareUrl}`;
  const href = `https://wa.me/?text=${encodeURIComponent(text)}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#25D366] text-white font-bold text-sm hover:bg-[#1fb857] transition-colors ${className}`}
    >
      <Share2 className="w-4 h-4 shrink-0" />
      <span>{label}</span>
    </a>
  );
}
