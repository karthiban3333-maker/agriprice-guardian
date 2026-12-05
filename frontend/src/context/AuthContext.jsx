import React, { createContext, useContext, useEffect, useState } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("apg_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("apg_token");
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get("/api/auth/me")
      .then((res) => {
        setUser(res.data);
        localStorage.setItem("apg_user", JSON.stringify(res.data));
      })
      .catch(() => {
        localStorage.removeItem("apg_token");
        localStorage.removeItem("apg_user");
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const _saveSession = (data) => {
    if (!data || typeof data !== "object" || !data.access_token || !data.user) {
      throw new Error(
        "Backend API is not connected on this domain yet. Run locally at http://127.0.0.1:5173 or connect your Render backend URL."
      );
    }
    localStorage.setItem("apg_token", data.access_token);
    localStorage.setItem("apg_user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const loginFarmer = async (email, password) => {
    const res = await api.post("/api/auth/login", { email, password });
    return _saveSession(res.data);
  };

  const loginAdmin = async (email, password) => {
    const res = await api.post("/api/auth/admin/login", { email, password });
    return _saveSession(res.data);
  };

  const registerFarmer = async (payload) => {
    const res = await api.post("/api/auth/register", payload);
    return _saveSession(res.data);
  };

  const startGuestSession = async (payload) => {
    const res = await api.post("/api/auth/guest", payload);
    return _saveSession(res.data);
  };

  const sendOtp = async (phone, purpose = "login") => {
    const res = await api.post("/api/auth/otp/send", { phone, purpose });
    return res.data;
  };

  const verifyOtp = async (payload) => {
    const res = await api.post("/api/auth/otp/verify", payload);
    return _saveSession(res.data);
  };

  const setPin = async (pin) => {
    const res = await api.post("/api/auth/pin/set", { pin });
    localStorage.setItem("apg_user", JSON.stringify(res.data));
    setUser(res.data);
    return res.data;
  };

  const loginWithPin = async (phone, pin) => {
    const res = await api.post("/api/auth/pin/login", { phone, pin });
    return _saveSession(res.data);
  };

  const registerDealer = async (payload) => {
    const res = await api.post("/api/dealer/register", payload);
    return _saveSession(res.data);
  };

  const refreshMe = async () => {
    const res = await api.get("/api/auth/me");
    localStorage.setItem("apg_user", JSON.stringify(res.data));
    setUser(res.data);
    return res.data;
  };

  const updateProfile = async (payload) => {
    const res = await api.patch("/api/auth/me", payload);
    localStorage.setItem("apg_user", JSON.stringify(res.data));
    setUser(res.data);
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem("apg_token");
    localStorage.removeItem("apg_user");
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        loginFarmer,
        loginAdmin,
        registerFarmer,
        startGuestSession,
        sendOtp,
        verifyOtp,
        setPin,
        loginWithPin,
        registerDealer,
        refreshMe,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
