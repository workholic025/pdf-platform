"use client";
import { useState, useCallback, useRef, useEffect } from "react";

interface Stage { pct: number; label: string; delayMs: number; }

const DEFAULT_STAGES: Stage[] = [
  { pct: 15, label: "Uploading…",  delayMs: 250  },
  { pct: 42, label: "Processing…", delayMs: 1100 },
  { pct: 71, label: "Analyzing…",  delayMs: 2600 },
  { pct: 88, label: "Finalizing…", delayMs: 4200 },
];

export interface SimProgress {
  pct:   number;
  label: string;
  start: () => void;
  finish: () => void;
  reset:  () => void;
}

export function useSimulatedProgress(stages: Stage[] = DEFAULT_STAGES): SimProgress {
  const [pct,   setPct]   = useState(0);
  const [label, setLabel] = useState("Processing…");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };

  const start = useCallback(() => {
    clearTimers();
    setPct(0);
    setLabel(stages[0]?.label ?? "Processing…");
    stages.forEach(stage => {
      const t = setTimeout(() => {
        setPct(stage.pct);
        setLabel(stage.label);
      }, stage.delayMs);
      timers.current.push(t);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = useCallback(() => {
    clearTimers();
    setPct(100);
    setLabel("Complete!");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reset = useCallback(() => {
    clearTimers();
    setPct(0);
    setLabel("Processing…");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => clearTimers(), []);

  return { pct, label, start, finish, reset };
}
