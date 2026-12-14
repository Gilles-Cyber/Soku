"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveCouncilAction } from "@/lib/school/actions/structure";
import { Button } from "@/components/ui/button";

type Decision = "" | "ADMIS" | "REDOUBLE" | "EXCLU" | "ADMIS_SOUS_RESERVE";

export type CouncilRow = {
  studentId: string;
  name: string;
  average: string;
  rank: string;
  appreciation: string;
  decision: Decision;
};

/** Conseil de classe : appréciation par élève et, au bilan annuel, décision. */
export function CouncilForm({ divisionId, period, rows }: { divisionId: string; period: string; rows: CouncilRow[] }) {
  const router = useRouter();
  const annual = period === "A";
  const [items, setItems] = useState(rows);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const set = (i: number, patch: Partial<CouncilRow>) => setItems((list) => list.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[40rem] text-sm">
          <thead>
            <tr className="bg-muted/60 text-left text-xs uppercase text-muted-foreground">
              <th className="px-3 py-2">Rang</th>
              <th className="px-3 py-2">Élève</th>
              <th className="px-3 py-2">Moy.</th>
              <th className="px-3 py-2">Appréciation du conseil</th>
              {annual && <th className="px-3 py-2">Décision</th>}
            </tr>
          </thead>
          <tbody>
            {items.map((r, i) => (
              <tr key={r.studentId} className="border-t border-border">
                <td className="px-3 py-1.5">{r.rank}</td>
                <td className="px-3 py-1.5">{r.name}</td>
                <td className="px-3 py-1.5 tabular-nums">{r.average}</td>
                <td className="px-3 py-1.5">
                  <input
                    aria-label={`Appréciation pour ${r.name}`}
                    value={r.appreciation}
                    maxLength={300}
                    onChange={(e) => set(i, { appreciation: e.target.value })}
                    className="h-9 w-full min-w-56 rounded-lg border border-input bg-background px-2"
                    placeholder="Ex. Travail sérieux, peut mieux faire en sciences"
                  />
                </td>
                {annual && (
                  <td className="px-3 py-1.5">
                    <select
                      aria-label={`Décision pour ${r.name}`}
                      value={r.decision}
                      onChange={(e) => set(i, { decision: e.target.value as Decision })}
                      className="h-9 rounded-lg border border-input bg-background px-2"
                    >
                      <option value="">—</option>
                      <option value="ADMIS">Admis</option>
                      <option value="ADMIS_SOUS_RESERVE">Admis sous réserve</option>
                      <option value="REDOUBLE">Redouble</option>
                      <option value="EXCLU">Exclu</option>
                    </select>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <Button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await saveCouncilAction({
                divisionId,
                period,
                items: items.map((r) => ({ studentId: r.studentId, appreciation: r.appreciation, decision: annual ? r.decision : "" })),
              });
              setMsg(res.ok ? { ok: true, text: res.message ?? "Enregistré." } : { ok: false, text: res.error });
              if (res.ok) router.refresh();
            })
          }
        >
          {pending ? "Enregistrement…" : "Enregistrer le conseil de classe"}
        </Button>
        <span aria-live="polite" className={msg?.ok ? "text-sm text-secondary" : "text-sm text-destructive"}>
          {msg?.text}
        </span>
      </div>
    </div>
  );
}
