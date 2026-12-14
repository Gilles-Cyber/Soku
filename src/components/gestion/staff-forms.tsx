"use client";

import { useActionState, useState, useTransition } from "react";
import { createStaffAction, resetStaffPasswordAction } from "@/lib/school/actions/staff";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

/** Création d'un compte du personnel : le mot de passe temporaire n'est affiché qu'une fois. */
export function StaffCreateForm() {
  const [state, action, pending] = useActionState(createStaffAction, null);
  return (
    <form action={action} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="st-name" className="mb-1 block text-sm font-medium">
            Nom complet
          </label>
          <Input id="st-name" name="name" required maxLength={120} />
        </div>
        <div>
          <label htmlFor="st-email" className="mb-1 block text-sm font-medium">
            Email (identifiant de connexion)
          </label>
          <Input id="st-email" name="email" type="email" required />
        </div>
        <div>
          <label htmlFor="st-role" className="mb-1 block text-sm font-medium">
            Rôle
          </label>
          <Select id="st-role" name="role" defaultValue="TEACHER">
            <option value="TEACHER">Enseignant</option>
            <option value="SECRETARY">Secrétariat</option>
            <option value="ACCOUNTANT">Économe / intendant</option>
            <option value="SCHOOL_ADMIN">Direction (admin)</option>
          </Select>
        </div>
        <div>
          <label htmlFor="st-subjects" className="mb-1 block text-sm font-medium">
            Matières (enseignant, facultatif)
          </label>
          <Input id="st-subjects" name="subjects" placeholder="Mathématiques, Physique" maxLength={300} />
        </div>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Création…" : "Créer le compte"}
      </Button>
      <div aria-live="polite">
        {state && !state.ok && <p className="text-sm text-destructive">{state.error}</p>}
        {state?.ok && state.data && (
          <div className="rounded-lg border border-secondary/40 bg-secondary/10 p-3 text-sm">
            <p>
              Compte créé pour <strong>{state.data.email}</strong>. Mot de passe temporaire (affiché une seule fois) :
            </p>
            <p className="my-2 select-all font-mono text-base font-bold">{state.data.temporaryPassword}</p>
            <p className="text-xs text-muted-foreground">Transmettez-le en main propre : la personne devra le changer à sa première connexion.</p>
          </div>
        )}
      </div>
    </form>
  );
}

export function ResetPasswordButton({ userId, name }: { userId: string; name: string }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col gap-1">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(`Réinitialiser le mot de passe de ${name} ?`)) return;
          start(async () => {
            const res = await resetStaffPasswordAction(userId);
            if (res.ok && res.data) {
              setResult(res.data.temporaryPassword);
              setError(null);
            } else if (!res.ok) setError(res.error);
          });
        }}
      >
        Réinitialiser le mot de passe
      </Button>
      <span aria-live="polite" className="text-xs">
        {result && (
          <>
            Nouveau mot de passe temporaire : <code className="select-all font-bold">{result}</code>
          </>
        )}
        {error && <span className="text-destructive">{error}</span>}
      </span>
    </span>
  );
}
