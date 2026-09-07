"use client";

import { SessionProvider } from "next-auth/react";
import type { ReactNode } from "react";
import { CelebrationProvider } from "@/components/gamification/celebration-provider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <CelebrationProvider>{children}</CelebrationProvider>
    </SessionProvider>
  );
}
