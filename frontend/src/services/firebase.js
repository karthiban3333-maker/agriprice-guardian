import { initializeApp, getApps } from "firebase/app";

// Firebase Web SDK configuration for AgriPrice Guardian (project: agri-c33a1)
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyAFoUs-hcLpDUUf3BDRsfjL-78fhoqqJNA",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "agri-c33a1.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "agri-c33a1",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "agri-c33a1.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "592142042351",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:592142042351:web:45f67e3eb48e36827b471a",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-SLWM4R4WHQ",
};

export const firebaseApp = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export async function initFirebaseAnalytics() {
  if (typeof window === "undefined") return null;
  try {
    const { getAnalytics, isSupported } = await import("firebase/analytics");
    if (await isSupported()) {
      return getAnalytics(firebaseApp);
    }
  } catch {
    // Ignore analytics errors when offline or blocked by adblockers
  }
  return null;
}

export function formatIndianE164(rawPhone) {
  const digits = String(rawPhone || "").replace(/\D+/g, "");
  let clean = digits;
  if (clean.length === 12 && clean.startsWith("91")) {
    clean = clean.slice(2);
  } else if (clean.length === 11 && clean.startsWith("0")) {
    clean = clean.slice(1);
  }
  if (clean.length === 10 && /^[6-9]/.test(clean)) {
    return `+91${clean}`;
  }
  if (String(rawPhone || "").trim().startsWith("+") && digits.length >= 10 && digits.length <= 15) {
    return `+${digits}`;
  }
  const err = new Error("Invalid phone number");
  err.code = "auth/invalid-phone-number";
  throw err;
}

export async function startFirebasePhoneOtp(rawPhone, containerId = "apg-recaptcha-container", lang = "ta") {
  const e164 = formatIndianE164(rawPhone);
  const { getAuth, RecaptchaVerifier, signInWithPhoneNumber } = await import("firebase/auth");
  const auth = getAuth(firebaseApp);
  auth.languageCode = lang === "en" ? "en" : "ta";

  if (typeof window !== "undefined" && window.__apgRecaptchaVerifier) {
    try {
      window.__apgRecaptchaVerifier.clear();
    } catch {
      // Ignore cleanup failures
    }
    window.__apgRecaptchaVerifier = null;
  }

  let container = typeof document !== "undefined" ? document.getElementById(containerId) : null;
  if (!container && typeof document !== "undefined") {
    container = document.createElement("div");
    container.id = containerId;
    document.body.appendChild(container);
  }
  if (container) {
    container.innerHTML = "";
  }

  const verifier = new RecaptchaVerifier(auth, containerId, {
    size: "invisible",
  });
  if (typeof window !== "undefined") {
    window.__apgRecaptchaVerifier = verifier;
  }

  return signInWithPhoneNumber(auth, e164, verifier);
}

export async function confirmFirebaseOtp(confirmationResult, otpCode) {
  if (!confirmationResult) {
    const err = new Error("Verification session expired");
    err.code = "auth/code-expired";
    throw err;
  }
  const cred = await confirmationResult.confirm(String(otpCode || "").trim());
  const idToken = await cred.user.getIdToken();
  return { idToken, user: cred.user };
}
