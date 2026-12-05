import axios from "axios";

const LONG_COMPUTE_PATHS = ["/api/advisor", "/api/predictions/generate", "/api/profit/calculate"];

const isLongComputeUrl = (url = "") => LONG_COMPUTE_PATHS.some((path) => url.includes(path));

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

api.interceptors.request.use((config) => {
  const method = (config.method || "get").toLowerCase();
  if (typeof navigator !== "undefined" && !navigator.onLine && method !== "get") {
    return Promise.reject(
      new Error("Offline mode: write actions are disabled while disconnected. Cached read data remains available.")
    );
  }

  if (isLongComputeUrl(config.url)) {
    config.timeout = Math.max(config.timeout || 0, 60000);
  }

  const token = localStorage.getItem("apg_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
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
    const isTimeoutOrNetwork =
      error.code === "ECONNABORTED" ||
      error.code === "ETIMEDOUT" ||
      (!error.response && !String(error.message || "").startsWith("Offline mode:"));

    if (config && isLongComputeUrl(config.url) && isTimeoutOrNetwork && !config.__retried) {
      config.__retried = true;
      config.timeout = 60000;
      return api(config);
    }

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
