"use client";
import { useState, useCallback, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";

export interface ConversionEntry {
  id:         string;
  toolSlug:   string;
  toolName:   string;
  inputName:  string;
  outputName: string;
  ts:         number;
}

const MAX = 8;

// Per-user key prevents User B from ever seeing User A's history on shared browsers.
const storageKey = (userId: string) => `doxpdf_history_${userId}`;

function readHistory(userId: string): ConversionEntry[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(storageKey(userId)) ?? "[]"); } catch { return []; }
}

export function useConversionHistory() {
  const { user, loading } = useAuth();
  // Only show and persist history for authenticated users.
  // During auth loading treat as guest to avoid flashing stale history.
  const userId = !loading && user ? user.id : null;

  const [history, setHistory] = useState<ConversionEntry[]>([]);

  useEffect(() => {
    // On login: load this user's scoped history.
    // On logout (userId → null): wipe in-memory history immediately.
    setHistory(userId ? readHistory(userId) : []);
  }, [userId]);

  const addEntry = useCallback((entry: Omit<ConversionEntry, "id" | "ts">) => {
    if (!userId) return;
    const key = storageKey(userId);
    const newEntry: ConversionEntry = {
      ...entry,
      id: Math.random().toString(36).slice(2),
      ts: Date.now(),
    };
    setHistory(prev => {
      const updated = [newEntry, ...prev].slice(0, MAX);
      try { localStorage.setItem(key, JSON.stringify(updated)); } catch { /* storage full */ }
      return updated;
    });
  }, [userId]);

  const clearHistory = useCallback(() => {
    if (userId) {
      try { localStorage.removeItem(storageKey(userId)); } catch { /* noop */ }
    }
    setHistory([]);
  }, [userId]);

  return { history, addEntry, clearHistory };
}

export function timeAgo(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff <  60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}
