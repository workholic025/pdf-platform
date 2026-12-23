"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { authApi, setAccessToken, UserOut } from "@/lib/auth-api";

interface AuthContextType {
  user: UserOut | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ totp_required: boolean; pending_token?: string }>;
  signup: (email: string, password: string, full_name?: string) => Promise<void>;
  loginWithGoogle: (id_token: string) => Promise<void>;
  loginWith2FA: (pending_token: string, code: string, backup_code?: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  updateUser: (data: Partial<UserOut>) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserOut | null>(null);
  // token mirrors the in-memory module-level token for React consumers
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // ── Bootstrap: restore session via HttpOnly refresh cookie ─────────────────
  useEffect(() => {
    // Remove any stale localStorage tokens from the old storage scheme
    if (typeof window !== "undefined") {
      localStorage.removeItem("doxpdf_token");
      localStorage.removeItem("doxpdf_refresh");
    }

    // Guests have no cached user: skip /auth/refresh so every anonymous page load
    // doesn't produce a 401 request + console error.
    if (typeof window !== "undefined" && !localStorage.getItem("doxpdf_user")) {
      setLoading(false);
      return;
    }

    // Try to restore a previous session using the HttpOnly refresh cookie
    authApi.refresh()
      .then(({ access_token }) => {
        setAccessToken(access_token);
        setToken(access_token);
        return authApi.getMe();
      })
      .then(u => {
        setUser(u);
        if (typeof window !== "undefined") {
          localStorage.setItem("doxpdf_user", JSON.stringify(u));
        }
      })
      .catch(() => {
        // No valid session — clear cached user
        setUser(null);
        if (typeof window !== "undefined") {
          localStorage.removeItem("doxpdf_user");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  // ── Persist helpers ────────────────────────────────────────────────────────

  const persist = useCallback((access_token: string, u: UserOut) => {
    setAccessToken(access_token);
    setToken(access_token);
    setUser(u);
    if (typeof window !== "undefined") {
      localStorage.setItem("doxpdf_user", JSON.stringify(u));
    }
  }, []);

  // ── Auth actions ───────────────────────────────────────────────────────────

  const login = async (email: string, password: string) => {
    const res = await authApi.login(email, password);
    if (res.totp_required) {
      return { totp_required: true, pending_token: res.pending_token ?? undefined };
    }
    if (res.user) persist(res.access_token, res.user);
    return { totp_required: false };
  };

  const signup = async (email: string, password: string, full_name?: string) => {
    const res = await authApi.register(email, password, full_name);
    if (res.user) persist(res.access_token, res.user);
  };

  const loginWithGoogle = async (id_token: string) => {
    const res = await authApi.googleAuth(id_token);
    if (res.user) persist(res.access_token, res.user);
  };

  const loginWith2FA = async (pending_token: string, code: string, backup_code?: string) => {
    const res = await authApi.validate2FA(pending_token, code, backup_code);
    if (res.user) persist(res.access_token, res.user);
  };

  const logout = useCallback(() => {
    // Fire the server call FIRST — headers are built synchronously from _accessToken,
    // which must still be set at this point so the backend accepts the request,
    // revokes the session, and clears the HttpOnly refresh cookie.
    authApi.logout().catch(() => {});
    // Clear local state after the fetch is dispatched
    setAccessToken(null);
    setToken(null);
    setUser(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem("doxpdf_user");
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const u = await authApi.getMe();
      setUser(u);
      if (typeof window !== "undefined") {
        localStorage.setItem("doxpdf_user", JSON.stringify(u));
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes("401")) {
        try {
          const { access_token } = await authApi.refresh();
          setAccessToken(access_token);
          setToken(access_token);
          const u = await authApi.getMe();
          setUser(u);
          if (typeof window !== "undefined") {
            localStorage.setItem("doxpdf_user", JSON.stringify(u));
          }
          return;
        } catch {
          // Refresh also failed
        }
      }
      logout();
    }
  }, [token, logout]);

  const updateUser = useCallback((data: Partial<UserOut>) => {
    if (!user) return;
    const updated = { ...user, ...data };
    setUser(updated);
    if (typeof window !== "undefined") {
      localStorage.setItem("doxpdf_user", JSON.stringify(updated));
    }
  }, [user]);

  return (
    <AuthContext.Provider value={{
      user, token, loading,
      login, signup, loginWithGoogle, loginWith2FA,
      logout, refreshUser, updateUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
