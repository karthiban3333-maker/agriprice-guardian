export function getCropEmoji(name = "") {
  const n = (name || "").toLowerCase();
  if (n.includes("tomato") || n.includes("தக்காளி")) return "🍅";
  if (n.includes("onion") || n.includes("வெங்காயம்")) return "🧅";
  if (n.includes("banana") || n.includes("வாழை")) return "🍌";
  if (n.includes("paddy") || n.includes("rice") || n.includes("நெல்")) return "🌾";
  if (n.includes("potato") || n.includes("உருளை")) return "🥔";
  if (n.includes("brinjal") || n.includes("eggplant") || n.includes("கத்திரி")) return "🍆";
  if (n.includes("coconut") || n.includes("தேங்காய்")) return "🥥";
  if (n.includes("chilli") || n.includes("மிளகாய்")) return "🌶️";
  if (n.includes("turmeric") || n.includes("மஞ்சள்")) return "🟡";
  if (n.includes("maize") || n.includes("corn") || n.includes("சோளம்")) return "🌽";
  if (n.includes("groundnut") || n.includes("நிலக்கடலை")) return "🥜";
  if (n.includes("sugarcane") || n.includes("கரும்பு")) return "🎋";
  if (n.includes("cotton") || n.includes("பருத்தி")) return "☁️";
  return "🌱";
}

export function toPerKg(pricePerQuintal) {
  const num = Number(pricePerQuintal || 0) / 100;
  return num >= 10 ? Math.round(num) : Number(num.toFixed(1));
}

export function speakAloud(text, lang = "ta") {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "ta" ? "ta-IN" : "en-IN";
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis failures cleanly
  }
}

export function friendlyErrorMessage(lang = "ta") {
  return lang === "ta"
    ? "தகவல் பெற முடியவில்லை. மீண்டும் முயற்சிக்கவும்."
    : "Could not load information right now. Please try again.";
}

const TAMIL_NUMBERS = [
  { words: ["இரண்டாயிரம்", "2000", "two thousand"], value: 2000 },
  { words: ["ஆயிரத்து ஐநூறு", "ஆயிரத்தி ஐநூறு", "1500", "fifteen hundred"], value: 1500 },
  { words: ["ஆயிரம்", "1000", "thousand"], value: 1000 },
  { words: ["ஐநூறு", "500", "five hundred"], value: 500 },
  { words: ["இருநூற்று ஐம்பது", "இருநூற்றி ஐம்பது", "250", "two fifty"], value: 250 },
  { words: ["இருநூறு", "200", "two hundred"], value: 200 },
  { words: ["நூறு", "100", "hundred"], value: 100 },
  { words: ["ஐம்பது", "50", "fifty"], value: 50 },
];

export function parseVoiceCrop(transcript = "", crops = []) {
  const clean = (transcript || "").trim().toLowerCase();
  if (!clean) return null;

  const aliases = {
    "தக்காளி": "tomato",
    "thakkali": "tomato",
    "வெங்காயம்": "onion",
    "vengayam": "onion",
    "வாழை": "banana",
    "வாழைப்பழம்": "banana",
    "vazhai": "banana",
    "நெல்": "paddy",
    "அரிசி": "paddy",
    "உருளை": "potato",
    "கத்திரி": "brinjal",
    "தேங்காய்": "coconut",
    "மிளகாய்": "chilli",
    "மஞ்சள்": "turmeric",
  };

  let normalizedTarget = clean;
  for (const [k, v] of Object.entries(aliases)) {
    if (clean.includes(k)) {
      normalizedTarget = v;
      break;
    }
  }

  return (
    crops.find(
      (c) =>
        (c.name && (clean.includes(c.name.toLowerCase()) || c.name.toLowerCase().includes(normalizedTarget))) ||
        (c.name_ta && clean.includes(c.name_ta.toLowerCase()))
    ) || null
  );
}

export function parseVoiceQuantityKg(transcript = "") {
  const clean = (transcript || "").trim().toLowerCase();
  if (!clean) return null;
  const digitsMatch = clean.match(/\d+/);
  if (digitsMatch) {
    const val = parseInt(digitsMatch[0], 10);
    if (val >= 10 && val <= 50000) return val;
  }
  for (const entry of TAMIL_NUMBERS) {
    if (entry.words.some((w) => clean.includes(w))) {
      return entry.value;
    }
  }
  return null;
}

export function parseVoiceGrade(transcript = "") {
  const clean = (transcript || "").trim().toLowerCase();
  if (!clean) return null;
  if (clean.includes("சிறந்த") || clean.includes("முதல்") || clean.includes("grade a") || clean === "a") return "A";
  if (clean.includes("நல்ல") || clean.includes("இரண்டாவது") || clean.includes("grade b") || clean === "b") return "B";
  if (clean.includes("சாதாரண") || clean.includes("grade c") || clean === "c") return "C";
  return null;
}

export const cropEmoji = getCropEmoji;
