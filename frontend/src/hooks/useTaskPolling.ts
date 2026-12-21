"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { getAccessToken } from "@/lib/auth-api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export interface PollResult {
  pct: number;
  label: string;
  done: boolean;
  failed: boolean;
  result: Record<string, unknown> | null;
  error: string | null;
  reset: () => void;
}

async function fetchStatus(taskId: string) {
  const token = getAccessToken();
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}/tasks/${taskId}`, { headers });
  if (!res.ok) throw new Error(`Status check failed (${res.status})`);
  return res.json() as Promise<{
    status: string;
    download_url: string | null;
    metadata: Record<string, unknown>;
  }>;
}

export function useTaskPolling(taskId: string | null, intervalMs = 700): PollResult {
  const [pct, setPct] = useState(0);
  const [label, setLabel] = useState("Processing…");
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollsRef = useRef(0);

  const stopPolling = useCallback(() => {
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
  }, []);

  const reset = useCallback(() => {
    stopPolling();
    setPct(0); setLabel("Processing…");
    setDone(false); setFailed(false);
    setResult(null); setError(null);
    pollsRef.current = 0;
  }, [stopPolling]);

  useEffect(() => {
    if (!taskId) return;
    pollsRef.current = 0;
    setPct(10); setLabel("Queued…");
    setDone(false); setFailed(false); setResult(null); setError(null);

    intervalRef.current = setInterval(async () => {
      pollsRef.current++;
      try {
        const data = await fetchStatus(taskId);
        if (data.status === "processing") {
          const p = Math.min(85, 20 + pollsRef.current * 4);
          setPct(p);
          setLabel("Processing…");
        } else if (data.status === "completed") {
          stopPolling();
          setPct(100);
          setLabel("Complete!");
          setDone(true);
          setResult({ ...data.metadata, download_url: data.download_url });
        } else if (data.status === "failed") {
          stopPolling();
          setFailed(true);
          const msg = typeof data.metadata?.error === "string" ? data.metadata.error : "Processing failed";
          setError(msg);
        }
        // "pending" → keep at 10%, keep polling
      } catch {
        stopPolling();
        setFailed(true);
        setError("Could not connect to server — check your connection");
      }
    }, intervalMs);

    return () => stopPolling();
  }, [taskId, stopPolling, intervalMs]);

  return { pct, label, done, failed, result, error, reset };
}
