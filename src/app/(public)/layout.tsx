import type { Metadata } from "next";
import { LogoBadge } from "@/components/brand/logo-mark";

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
  // Le jeton du lien ne doit pas fuiter vers des sites tiers via l'en-tÃªte Referer.
  referrer: "no-referrer",
};

/** Pages publiques Ã  jeton (portail parent sans compte, vÃ©rification de carte). */
export default function PublicTokenLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-full bg-background print:bg-white">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3 font-display font-bold text-primary print:hidden">
        <LogoBadge className="h-7 w-7" />
        SOKU
      </div>
      <main className="mx-auto max-w-5xl p-4 sm:p-6 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}
