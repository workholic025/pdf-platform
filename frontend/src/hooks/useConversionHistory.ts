"use client";
import { useState, useCallback, useEffect } from "react";

export interface ConversionEntry {
  id:         string;
  toolSlug:   string;
  toolName:   string;
  inputName:  string;
  outputName: string;
  ts:         number;
}

const KEY = "doxpdf_conv_history";
const MAX = 8;

function readHistory(): ConversionEntry[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
}

export function useConversionHistory() {
  const [history, setHistory] = useState<ConversionEntry[]>([]);

  useEffect(() => { setHistory(readHistory()); }, []);

  const addEntry = useCallback((entry: Omit<ConversionEntry, "id" | "ts">) => {
    const newEntry: ConversionEntry = {
      ...entry,
      id: Math.random().toString(36).slice(2),
      ts: Date.now(),
    };
    setHistory(prev => {
      const updated = [newEntry, ...prev].slice(0, MAX);
      try { localStorage.setItem(KEY, JSON.stringify(updated)); } catch { /* storage full */ }
      return updated;
    });
  }, []);

  const clearHistory = useCallback(() => {
    try { localStorage.removeItem(KEY); } catch { /* noop */ }
    setHistory([]);
  }, []);

  return { history, addEntry, clearHistory };
}

export function timeAgo(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff <  60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}
