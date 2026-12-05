import React from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { Printer, Sprout, Copy, ArrowLeft } from "lucide-react";
import PublicNavbar from "../../components/PublicNavbar";
import WhatsAppShareButton from "../../components/WhatsAppShareButton";
import { useToast } from "../../context/ToastContext";

export default function QrSharePage() {
  const { showToast } = useToast();
  const appUrl = typeof window !== "undefined" ? window.location.origin : "https://agriprice.in";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      showToast("App link copied!");
    } catch {
      showToast(appUrl);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F5] text-[#1D2B24]">
      <div className="print:hidden">
        <PublicNavbar />
      </div>

      <main className="max-w-2xl mx-auto px-4 py-10">
        <div className="print:hidden mb-4 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#174D35] hover:underline">
            <ArrowLeft className="w-4 h-4" /> Back to Home
          </Link>
        </div>

        <div className="bg-white rounded-3xl border-2 border-[#174D35]/20 shadow-md p-8 text-center print:shadow-none print:border-2">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#E8F3EA] text-[#174D35] text-xs font-bold mb-4">
            <Sprout className="w-4 h-4 text-[#238653]" />
            <span>AgriPrice Guardian • உழவர் சந்தை விலை வழிகாட்டி</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#174D35]">
            Scan to Check Mandi Prices &amp; Best Buyers
          </h1>
          <p className="mt-2 text-base font-semibold text-[#238653]">
            இன்றைய மண்டி விலை &amp; சிறந்த வாங்குநரை அறிய ஸ்கேன் செய்யுங்கள்
          </p>

          <div className="my-7 inline-block p-5 bg-white rounded-2xl border-2 border-[#174D35]">
            <QRCodeSVG value={appUrl} size={230} level="M" includeMargin={false} fgColor="#174D35" />
          </div>

          <p className="text-sm font-mono bg-[#F6F8F5] py-2.5 px-4 rounded-xl inline-block text-[#1D2B24] break-all">
            {appUrl}
          </p>

          <p className="mt-4 text-xs text-slate-600 max-w-md mx-auto">
            Point your mobile camera or Google Lens at this QR code to open AgriPrice Guardian immediately — no login required to explore prices!
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#174D35] text-white font-bold text-sm hover:bg-[#238653]"
            >
              <Printer className="w-4 h-4" /> Print QR Poster
            </button>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold text-sm hover:bg-slate-50"
            >
              <Copy className="w-4 h-4" /> Copy Link
            </button>
            <WhatsAppShareButton label="Share on WhatsApp" />
          </div>
        </div>
      </main>
    </div>
  );
}
