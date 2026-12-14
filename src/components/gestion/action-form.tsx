"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button, type ButtonProps } from "@/components/ui/button";
import type { ActionResult } from "@/lib/school/action-result";
import { cn } from "@/lib/utils";

type FormAction = (prev: ActionResult<unknown> | null, formData: FormData) => Promise<ActionResult<unknown>>;

/**
 * Formulaire branché sur une action serveur : affiche les erreurs / confirmations
 * (annoncées aux lecteurs d'écran) et rafraîchit la page après succès.
 */
export function ActionForm({
  action,
  children,
  submitLabel,
  pendingLabel = "Enregistrement…",
  resetOnSuccess = false,
  className,
  submitVariant,
  submitSize,
  hideSubmit = false,
}: {
  action: FormAction;
  children: React.ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  resetOnSuccess?: boolean;
  className?: string;
  submitVariant?: ButtonProps["variant"];
  submitSize?: ButtonProps["size"];
  hideSubmit?: boolean;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(action, null);

  useEffect(() => {
    if (state?.ok) {
      if (resetOnSuccess) formRef.current?.reset();
      router.refresh();
    }
  }, [state, resetOnSuccess, router]);

  return (
    <form ref={formRef} action={formAction} className={cn("space-y-4", className)}>
      {children}
      <div aria-live="polite" className="min-h-0">
        {state && !state.ok && <p className="text-sm text-destructive">{state.error}</p>}
        {state?.ok && state.message && <p className="text-sm text-secondary">{state.message}</p>}
      </div>
      {!hideSubmit && (
        <Button type="submit" disabled={pending} variant={submitVariant} size={submitSize}>
          {pending ? pendingLabel : submitLabel}
        </Button>
      )}
    </form>
  );
}
