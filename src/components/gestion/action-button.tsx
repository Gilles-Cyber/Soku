"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, type ButtonProps } from "@/components/ui/button";
import type { ActionResult } from "@/lib/school/action-result";

/**
 * Bouton qui déclenche une action serveur (déjà liée à ses arguments via .bind),
 * avec confirmation facultative et message d'erreur.
 */
export function ActionButton({
  action,
  children,
  confirm,
  variant = "outline",
  size = "sm",
  className,
  onDone,
}: {
  action: () => Promise<ActionResult<unknown>>;
  children: React.ReactNode;
  confirm?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
  onDone?: (result: ActionResult<unknown>) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <span className="inline-flex flex-col gap-1">
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setError(null);
          setMessage(null);
          startTransition(async () => {
            const res = await action();
            if (res.ok) {
              setMessage(res.message ?? null);
              router.refresh();
            } else setError(res.error);
            onDone?.(res);
          });
        }}
      >
        {pending ? "…" : children}
      </Button>
      <span aria-live="polite">
        {error && <span className="text-xs text-destructive">{error}</span>}
        {message && <span className="text-xs text-secondary">{message}</span>}
      </span>
    </span>
  );
}
