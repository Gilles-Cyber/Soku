"use client";

import { createContext, useCallback, useContext, useRef, type ReactNode } from "react";
import confetti from "canvas-confetti";

type CelebrationOptions = {
  /** 0 (subtle) to 1 (max confetti). Defaults to 0.6. */
  intensity?: number;
};

type CelebrationContextValue = {
  celebrate: (options?: CelebrationOptions) => void;
};

const CelebrationContext = createContext<CelebrationContextValue | null>(null);

const BRAND_COLORS = ["#8a5f3b", "#6f8a3a", "#2a7478", "#d6a24a"];

export function CelebrationProvider({ children }: { children: ReactNode }) {
  const reducedMotionRef = useRef<boolean | null>(null);

  const celebrate = useCallback((options?: CelebrationOptions) => {
    if (typeof window === "undefined") return;
    if (reducedMotionRef.current === null) {
      reducedMotionRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
    if (reducedMotionRef.current) return;

    const intensity = options?.intensity ?? 0.6;
    confetti({
      particleCount: Math.round(80 * intensity) + 20,
      spread: 70,
      startVelocity: 35,
      origin: { y: 0.7 },
      colors: BRAND_COLORS,
      zIndex: 200,
    });
  }, []);

  return (
    <CelebrationContext.Provider value={{ celebrate }}>{children}</CelebrationContext.Provider>
  );
}

export function useCelebration() {
  const ctx = useContext(CelebrationContext);
  if (!ctx) throw new Error("useCelebration must be used within a CelebrationProvider");
  return ctx;
}
