import axios from "axios";

const LONG_COMPUTE_PATHS = ["/api/advisor", "/api/predictions/generate", "/api/profit/calculate"];
const OTP_PATHS = ["/api/auth/otp/send", "/api/auth/otp/verify"];

const isLongComputeUrl = (url = "") => LONG_COMPUTE_PATHS.some((path) => url.includes(path));
const isOtpUrl = (url = "") => OTP_PATHS.some((path) => url.includes(path));
const isAdminUrl = (url = "") => url.includes("/api/admin");

const resolveBaseUrl = () => {
  if (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  if (typeof window !== "undefined") {
    try {
      const override = window.localStorage.getItem("apg_api_url");
      if (override) return override;
    } catch {
      // Ignore storage access errors
    }
  }
  return "";
};

const api = axios.create({
  baseURL: resolveBaseUrl(),
  timeout: 20000,
});

function emitWaking(isWaking) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("apg:server-waking", { detail: isWaking }));
  }
}

export function getCachedData(key) {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setCachedData(key, data) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify({ data, savedAt: new Date().toISOString() }));
  } catch {
    // Ignore storage quota errors
  }
}

export function warmUpBackend() {
  return api.get("/api/health", { timeout: 45000 }).catch(() => null);
}

api.interceptors.request.use((config) => {
  const method = (config.method || "get").toLowerCase();
  if (typeof navigator !== "undefined" && !navigator.onLine && method !== "get") {
    return Promise.reject(
      new Error("OFFLINE_WRITE_BLOCKED")
    );
  }

  if (isLongComputeUrl(config.url) || isOtpUrl(config.url)) {
    config.timeout = Math.max(config.timeout || 0, 60000);
  } else if (isAdminUrl(config.url)) {
    config.timeout = Math.max(config.timeout || 0, 45000);
  } else if (method === "get" && config.__retried) {
    config.timeout = 45000;
  }

  // Show gentle "server waking up" banner if a request takes >3.5s
  if (typeof window !== "undefined" && !config.__wakeTimer) {
    config.__wakeTimer = window.setTimeout(() => emitWaking(true), 3500);
  }

  const token = localStorage.getItem("apg_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    if (response.config?.__wakeTimer) {
      clearTimeout(response.config.__wakeTimer);
    }
    emitWaking(false);

    const method = (response.config?.method || "get").toLowerCase();
    if (method === "get" && typeof window !== "undefined") {
      const ts = new Date().toISOString();
      try {
        localStorage.setItem("apg_last_sync_at", ts);
      } catch {
        // Ignore storage errors
      }
      window.dispatchEvent(new CustomEvent("apg:data-synced", { detail: ts }));
    }
    return response;
  },
  async (error) => {
    const config = error.config;
    if (config?.__wakeTimer) {
      clearTimeout(config.__wakeTimer);
    }

    const method = (config?.method || "get").toLowerCase();
    const isTimeoutOrNetwork =
      error.code === "ECONNABORTED" ||
      error.code === "ETIMEDOUT" ||
      (!error.response && error.message !== "OFFLINE_WRITE_BLOCKED");

    // Retry once on timeout/network failure:
    // - 60s for long compute or OTP send/verify (server may be waking up)
    // - 45s for all admin requests and GET requests
    if (config && isTimeoutOrNetwork && !config.__retried) {
      if (isLongComputeUrl(config.url) || isOtpUrl(config.url)) {
        config.__retried = true;
        config.timeout = 60000;
        emitWaking(true);
        return api(config);
      }
      if (isAdminUrl(config.url) || method === "get") {
        config.__retried = true;
        config.timeout = 45000;
        emitWaking(true);
        return api(config);
      }
    }

    emitWaking(false);

    if (error.response && error.response.status === 401) {
      const path = window.location.pathname;
      if (
        !path.startsWith("/login") &&
        !path.startsWith("/register") &&
        !path.startsWith("/admin/login")
      ) {
        localStorage.removeItem("apg_token");
        localStorage.removeItem("apg_user");
      }
    }
    return Promise.reject(error);
  }
);

export default api;
