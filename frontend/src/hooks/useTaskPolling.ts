"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { getFreshToken } from "@/lib/api-client";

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
  const token = await getFreshToken();
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}/tasks/${taskId}`, { headers });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(typeof body?.detail === "string" ? body.detail : `Status check failed (${res.status})`);
  }
  return res.json() as Promise<{
    status: string;
    download_url: string | null;
    metadata: Record<string, unknown>;
  }>;
}

const MAX_WAIT_MS = 15 * 60 * 1000; // longest tool timeout is 5 min; this is a safety net

export function useTaskPolling(taskId: string | null, intervalMs = 700): PollResult {
  const [pct, setPct] = useState(0);
  const [label, setLabel] = useState("Processing…");
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollsRef = useRef(0);
  const startedRef = useRef(0);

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
    startedRef.current = Date.now();
    setPct(10); setLabel("Queued…");
    setDone(false); setFailed(false); setResult(null); setError(null);

    intervalRef.current = setInterval(async () => {
      pollsRef.current++;
      // Never spin forever: give up after MAX_WAIT_MS and show an error banner.
      if (Date.now() - startedRef.current > MAX_WAIT_MS) {
        stopPolling();
        setFailed(true);
        setError("This is taking much longer than expected. Please try again with a smaller file.");
        return;
      }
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
        } else if (data.status === "expired") {
          stopPolling();
          setFailed(true);
          setError(typeof data.metadata?.error === "string" ? data.metadata.error
            : "This file expired and was auto-deleted after 2 days.");
        } else if (data.status === "failed") {
          stopPolling();
          setFailed(true);
          const msg = typeof data.metadata?.error === "string" ? data.metadata.error : "Processing failed";
          setError(msg);
        }
        // "pending" → keep at 10%, keep polling
      } catch (e) {
        stopPolling();
        setFailed(true);
        setError(e instanceof Error && e.message && !/failed to fetch|networkerror|load failed/i.test(e.message)
          ? e.message
          : "Could not connect to server — check your connection");
      }
    }, intervalMs);

    return () => stopPolling();
  }, [taskId, stopPolling, intervalMs]);

  return { pct, label, done, failed, result, error, reset };
}
