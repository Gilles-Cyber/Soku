"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reenrollAction } from "@/lib/school/actions/students";
import { Button } from "@/components/ui/button";

export type ReenrollRow = {
  studentId: string;
  name: string;
  matricule: string;
  fromDivision: string;
  decision: string;
  suggestedDivisionId: string;
  repeating: boolean;
  selected: boolean;
};

export function ReenrollTable({
  targetYearId,
  rows,
  divisions,
}: {
  targetYearId: string;
  rows: ReenrollRow[];
  divisions: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [state, setState] = useState(() =>
    Object.fromEntries(rows.map((r) => [r.studentId, { divisionId: r.suggestedDivisionId, repeating: r.repeating, selected: r.selected }]))
  );
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const selected = rows.filter((r) => state[r.studentId].selected && state[r.studentId].divisionId);

  const update = (id: string, patch: Partial<(typeof state)[string]>) =>
    setState((s) => ({ ...s, [id]: { ...s[id], ...patch } }));

  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-max text-sm">
          <thead>
            <tr className="bg-muted/60 text-left text-xs uppercase text-muted-foreground">
              <th className="px-3 py-2">
                <span className="sr-only">Sélection</span>
              </th>
              <th className="px-3 py-2">Élève</th>
              <th className="px-3 py-2">Classe précédente</th>
              <th className="px-3 py-2">Décision</th>
              <th className="px-3 py-2">Nouvelle classe</th>
              <th className="px-3 py-2">Redoublant</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const st = state[r.studentId];
              return (
                <tr key={r.studentId} className="border-t border-border">
                  <td className="px-3 py-1.5">
                    <input
                      type="checkbox"
                      className="h-4 w-4"
                      aria-label={`Réinscrire ${r.name}`}
                      checked={st.selected}
                      onChange={(e) => update(r.studentId, { selected: e.target.checked })}
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    {r.name} <span className="text-xs text-muted-foreground">{r.matricule}</span>
                  </td>
                  <td className="px-3 py-1.5">{r.fromDivision}</td>
                  <td className="px-3 py-1.5">{r.decision}</td>
                  <td className="px-3 py-1.5">
                    <select
                      aria-label={`Nouvelle classe de ${r.name}`}
                      className="h-8 rounded border border-input bg-background px-2"
                      value={st.divisionId}
                      onChange={(e) => update(r.studentId, { divisionId: e.target.value })}
                    >
                      <option value="">—</option>
                      {divisions.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="checkbox"
                      className="h-4 w-4"
                      aria-label={`${r.name} redoublant`}
                      checked={st.repeating}
                      onChange={(e) => update(r.studentId, { repeating: e.target.checked })}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          disabled={pending || selected.length === 0}
          onClick={() =>
            start(async () => {
              const res = await reenrollAction({
                targetYearId,
                items: selected.map((r) => ({
                  studentId: r.studentId,
                  divisionId: state[r.studentId].divisionId,
                  repeating: state[r.studentId].repeating,
                })),
              });
              setMsg(res.ok ? { ok: true, text: res.message ?? "Fait." } : { ok: false, text: res.error });
              if (res.ok) router.refresh();
            })
          }
        >
          {pending ? "Réinscription…" : `Réinscrire ${selected.length} élève(s)`}
        </Button>
        <span aria-live="polite" className={msg?.ok ? "text-sm text-secondary" : "text-sm text-destructive"}>
          {msg?.text}
        </span>
      </div>
    </div>
  );
}
