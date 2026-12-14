"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/** Copie un texte (lien parent, message) dans le presse-papiers. */
export function CopyButton({ text, label = "Copier" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {
          setDone(false);
        }
      }}
    >
      <span aria-live="polite">{done ? "Copié" : label}</span>
    </Button>
  );
}
