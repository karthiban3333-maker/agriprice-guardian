import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "",
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("apg_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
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
