"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { authApi, UserOut } from "@/lib/auth-api";

interface AuthContextType {
  user: UserOut | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ totp_required: boolean; pending_token?: string }>;
  signup: (email: string, password: string, full_name?: string) => Promise<void>;
  loginWithGoogle: (id_token: string) => Promise<void>;
  loginWith2FA: (pending_token: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUser: (data: Partial<UserOut>) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

function setTokenCookie(token: string) {
  document.cookie = `doxpdf_token=${token}; path=/; max-age=${7 * 24 * 3600}; SameSite=Lax`;
}

function clearTokenCookie() {
  document.cookie = "doxpdf_token=; path=/; max-age=0; SameSite=Lax";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserOut | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedToken = localStorage.getItem("doxpdf_token");
    const storedUser = localStorage.getItem("doxpdf_user");
    if (storedToken && storedUser) {
      try {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem("doxpdf_token");
        localStorage.removeItem("doxpdf_user");
        localStorage.removeItem("doxpdf_refresh");
      }
    }
    setLoading(false);
  }, []);

  const persist = (access_token: string, user: UserOut, refresh_token?: string | null) => {
    localStorage.setItem("doxpdf_token", access_token);
    localStorage.setItem("doxpdf_user", JSON.stringify(user));
    if (refresh_token) localStorage.setItem("doxpdf_refresh", refresh_token);
    setTokenCookie(access_token);
    setToken(access_token);
    setUser(user);
  };

  const login = async (email: string, password: string) => {
    const res = await authApi.login(email, password);
    if (res.totp_required) {
      return { totp_required: true, pending_token: res.pending_token ?? undefined };
    }
    if (res.user) persist(res.access_token, res.user, res.refresh_token);
    return { totp_required: false };
  };

  const signup = async (email: string, password: string, full_name?: string) => {
    const res = await authApi.register(email, password, full_name);
    if (res.user) persist(res.access_token, res.user, res.refresh_token);
  };

  const loginWithGoogle = async (id_token: string) => {
    const res = await authApi.googleAuth(id_token);
    if (res.user) persist(res.access_token, res.user, res.refresh_token);
  };

  const loginWith2FA = async (pending_token: string, code: string) => {
    const res = await authApi.validate2FA(pending_token, code);
    if (res.user) persist(res.access_token, res.user, res.refresh_token);
  };

  const logout = async () => {
    const refresh = localStorage.getItem("doxpdf_refresh");
    if (refresh) {
      try { await authApi.logout(refresh); } catch { /* ignore */ }
    }
    localStorage.removeItem("doxpdf_token");
    localStorage.removeItem("doxpdf_user");
    localStorage.removeItem("doxpdf_refresh");
    clearTokenCookie();
    setToken(null);
    setUser(null);
  };

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const u = await authApi.getMe();
      setUser(u);
      localStorage.setItem("doxpdf_user", JSON.stringify(u));
    } catch {
      await logout();
    }
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateUser = (data: Partial<UserOut>) => {
    if (!user) return;
    const updated = { ...user, ...data };
    setUser(updated);
    localStorage.setItem("doxpdf_user", JSON.stringify(updated));
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, signup, loginWithGoogle, loginWith2FA, logout, refreshUser, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
