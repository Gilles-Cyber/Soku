"use client";

import { useActionState } from "react";
import { importCsvAction } from "@/lib/school/actions/students";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Import CSV : « Vérifier » (aucune écriture) puis « Importer ». Affiche le rapport ligne par ligne. */
export function ImportForm() {
  const [state, action, pending] = useActionState(importCsvAction, null);
  const report = state?.ok ? state.data : undefined;
  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="file" className="mb-1.5 block text-sm font-medium">
          Fichier CSV (séparateur « ; » ou « , », 1 Mo max.)
        </label>
        <Input id="file" name="file" type="file" accept=".csv,text/csv,text/plain" required />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="mode" value="check" variant="outline" disabled={pending}>
          {pending ? "Analyse…" : "Vérifier le fichier"}
        </Button>
        <Button type="submit" name="mode" value="import" disabled={pending}>
          Importer les lignes valides
        </Button>
      </div>
      <div aria-live="polite">
        {state && !state.ok && <p className="text-sm text-destructive">{state.error}</p>}
        {state?.ok && <p className="text-sm font-medium">{state.message}</p>}
        {report && report.issues.length > 0 && (
          <div className="mt-3 max-h-80 overflow-y-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <caption className="sr-only">Problèmes détectés</caption>
              <thead>
                <tr className="bg-muted/60 text-left text-xs uppercase">
                  <th className="px-3 py-2">Ligne</th>
                  <th className="px-3 py-2">Problème</th>
                </tr>
              </thead>
              <tbody>
                {report.issues.map((i, k) => (
                  <tr key={k} className="border-t border-border">
                    <td className="px-3 py-1.5">{i.line}</td>
                    <td className="px-3 py-1.5">{i.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </form>
  );
}
