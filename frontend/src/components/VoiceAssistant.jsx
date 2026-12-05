import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Mic, MicOff, Send, Volume2, VolumeX, X, MessageSquare } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { executeVoiceQuery, EXAMPLE_VOICE_PHRASES } from "../services/voiceIntents";

export default function VoiceAssistant() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const SpeechRecognition =
    typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const speechSupported = Boolean(SpeechRecognition);
  const synthesisSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  const [open, setOpen] = useState(false);
  const [voiceLang, setVoiceLang] = useState(
    (user?.preferred_language || localStorage.getItem("apg_lang") || "ta") === "en" ? "en-IN" : "ta-IN"
  );
  const [listening, setListening] = useState(false);
  const [queryText, setQueryText] = useState("");
  const [reply, setReply] = useState(null);
  const [busy, setBusy] = useState(false);
  const recognitionRef = useRef(null);

  const speakText = (text, langCode) => {
    if (!synthesisSupported || !text) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = langCode === "ta" ? "ta-IN" : "en-IN";
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis errors
    }
  };

  const stopSpeaking = () => {
    if (synthesisSupported) {
      window.speechSynthesis.cancel();
    }
  };

  const runQuery = async (inputText) => {
    const text = (inputText ?? queryText).trim();
    if (!text) return;
    setBusy(true);
    try {
      const res = await executeVoiceQuery(
        text,
        { lat: user?.latitude, lng: user?.longitude },
        voiceLang.startsWith("ta") ? "ta" : "en"
      );
      setReply(res);
      speakText(res.replyText, res.replyLang);
    } catch {
      setReply({
        ok: false,
        replyText: "Unable to fetch market data right now. Please check your connection.",
      });
    } finally {
      setBusy(false);
    }
  };

  const toggleMic = () => {
    if (!speechSupported) return;
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const rec = new SpeechRecognition();
    rec.lang = voiceLang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      setQueryText(transcript);
      if (transcript) {
        runQuery(transcript);
      }
    };

    recognitionRef.current = rec;
    rec.start();
  };

  return (
    <>
      {/* Floating Assistant Trigger Button positioned cleanly above the 4 bottom tabs */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={speechSupported ? "Open Tamil & English Voice Assistant" : "Open Market Query Assistant"}
        className="fixed bottom-24 right-4 z-40 min-w-[56px] min-h-[56px] px-4 rounded-full bg-[#174D35] text-white shadow-lg border-2 border-[#E7A83E] hover:bg-[#238653] flex items-center gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-[#E7A83E]"
      >
        {speechSupported ? <Mic className="w-5 h-5 text-[#E7A83E]" /> : <MessageSquare className="w-5 h-5 text-[#E7A83E]" />}
        <span className="hidden sm:inline text-xs font-bold">
          {voiceLang.startsWith("ta") ? "தமிழ் உதவி" : "Voice Ask"}
        </span>
      </button>

      {/* Bottom Sheet / Panel */}
      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            role="dialog"
            aria-label="Tamil & English Market Assistant"
            className="bg-white dark:bg-slate-900 w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl p-5 shadow-2xl border border-emerald-900/15 space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#174D35] dark:text-emerald-300">
                  {voiceLang.startsWith("ta") ? "தமிழ் & English குரல் உதவியாளர்" : "Tamil & English Market Assistant"}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Deterministic data queries using your live AgriPrice Guardian APIs (no fabricated answers).
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setOpen(false);
                }}
                aria-label="Close assistant"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Language Selector */}
            <div className="flex items-center gap-2">
              {[
                { code: "ta-IN", label: "தமிழ் (ta-IN)" },
                { code: "en-IN", label: "English (en-IN)" },
              ].map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setVoiceLang(opt.code)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                    voiceLang === opt.code
                      ? "bg-[#174D35] text-white border-[#174D35]"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Input & Mic / Typing Correction */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runQuery();
              }}
              className="flex items-center gap-2"
            >
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-label={listening ? "Stop listening" : "Start speaking"}
                  className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shrink-0 ${
                    listening
                      ? "bg-red-600 text-white"
                      : "bg-[#E8F3EA] text-[#174D35] hover:bg-[#d8ecdc]"
                  }`}
                >
                  {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
              )}
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder={
                  speechSupported
                    ? "Tap mic or type your question..."
                    : "Type your market question (speech unavailable in this browser)..."
                }
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                aria-label="Send query"
                className="min-w-[44px] min-h-[44px] px-3.5 rounded-xl bg-[#238653] text-white hover:bg-[#174D35] flex items-center justify-center shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>

            {listening && (
              <p className="text-xs font-semibold text-red-600">
                Listening ({voiceLang})... Speak clearly now.
              </p>
            )}

            {/* Reply Box */}
            {reply && (
              <div
                className={`p-4 rounded-xl border text-sm space-y-2 ${
                  reply.ok
                    ? "bg-[#E8F3EA]/70 border-[#238653]/30 text-[#1D2B24]"
                    : "bg-amber-50 border-amber-200 text-amber-950"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium leading-relaxed">{reply.replyText}</p>
                  {synthesisSupported && (
                    <div className="flex gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => speakText(reply.replyText, reply.replyLang)}
                        title="Speak reply"
                        className="p-1.5 rounded-lg bg-white text-[#174D35] border border-slate-200"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={stopSpeaking}
                        title="Stop audio"
                        className="p-1.5 rounded-lg bg-white text-slate-600 border border-slate-200"
                      >
                        <VolumeX className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
                {reply.navigateTo && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate(reply.navigateTo);
                    }}
                    className="text-xs font-bold text-[#174D35] underline"
                  >
                    Open Page →
                  </button>
                )}
              </div>
            )}

            {/* Example Phrases */}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Example Phrases (Tap to Run)
              </p>
              <div className="flex flex-wrap gap-2">
                {EXAMPLE_VOICE_PHRASES.map((ex, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setQueryText(ex.text);
                      runQuery(ex.text);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#F6F8F5] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-[#1D2B24] dark:text-slate-200 hover:bg-[#E8F3EA]"
                  >
                    {ex.text}
                  </button>
                ))}
              </div>
            </div>

            {!speechSupported && (
              <p className="text-[11px] text-slate-500">
                Note: Microphone speech recognition is not supported by this browser. Use the text box or example chips above.
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
