import { initializeApp, getApps } from "firebase/app";

// Public client configuration for Firebase project agri-c33a1
export const firebaseConfig = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || "AIzaSyAFoUs-hcLpDUUf3BDRsfjL-78fhoqqJNA",
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || "agri-c33a1.firebaseapp.com",
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || "agri-c33a1",
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || "agri-c33a1.firebasestorage.app",
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || "592142042351",
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || "1:592142042351:web:45f67e3eb48e36827b471a",
  measurementId: import.meta.env?.VITE_FIREBASE_MEASUREMENT_ID || "G-SLWM4R4WHQ",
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
    // Ignore analytics errors when blocked or unsupported
  }
  return null;
}
