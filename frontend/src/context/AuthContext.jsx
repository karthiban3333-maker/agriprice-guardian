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

  const loginFarmer = async (email, password) => {
    const res = await api.post("/api/auth/login", { email, password });
    localStorage.setItem("apg_token", res.data.access_token);
    localStorage.setItem("apg_user", JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const loginAdmin = async (email, password) => {
    const res = await api.post("/api/auth/admin/login", { email, password });
    localStorage.setItem("apg_token", res.data.access_token);
    localStorage.setItem("apg_user", JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const registerFarmer = async (payload) => {
    const res = await api.post("/api/auth/register", payload);
    localStorage.setItem("apg_token", res.data.access_token);
    localStorage.setItem("apg_user", JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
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
