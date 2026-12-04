import axios from "axios";

const api = axios.create({
  baseURL: (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_URL) || "",
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const method = (config.method || "get").toLowerCase();
  if (typeof navigator !== "undefined" && !navigator.onLine && method !== "get") {
    return Promise.reject(
      new Error("Offline mode: write actions are disabled while disconnected. Cached read data remains available.")
    );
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
  (error) => {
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
