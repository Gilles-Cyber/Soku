"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveRollCallAction } from "@/lib/school/actions/vie-scolaire";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Status = "PRESENT" | "ABSENT" | "RETARD" | "EXCUSE";
const OPTIONS: { value: Status; label: string; short: string }[] = [
  { value: "PRESENT", label: "Présent", short: "P" },
  { value: "ABSENT", label: "Absent", short: "A" },
  { value: "RETARD", label: "En retard", short: "R" },
  { value: "EXCUSE", label: "Excusé", short: "E" },
];

export type RollRow = { studentId: string; name: string; status: Status; hours: number };

/** Appel d'une classe : tout le monde présent par défaut, on ne touche qu'aux absents. */
export function RollCall({
  divisionId,
  date,
  session,
  defaultHours,
  rows,
}: {
  divisionId: string;
  date: string;
  session: string;
  defaultHours: number;
  rows: RollRow[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(rows);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const set = (i: number, patch: Partial<RollRow>) => setItems((list) => list.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const counts = OPTIONS.map((o) => ({ ...o, n: items.filter((r) => r.status === o.value).length }));

  return (
    <div>
      <p className="mb-3 text-sm" aria-live="polite">
        {counts.map((c) => `${c.label} : ${c.n}`).join(" · ")}
      </p>
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {items.map((r, i) => (
          <li key={r.studentId} className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center">
            <span className="flex-1 text-sm">
              <span className="mr-2 text-muted-foreground">{i + 1}.</span>
              {r.name}
            </span>
            <fieldset className="flex items-center gap-1">
              <legend className="sr-only">Présence de {r.name}</legend>
              {OPTIONS.map((o) => (
                <label
                  key={o.value}
                  className={cn(
                    "cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium focus-within:ring-2 focus-within:ring-ring",
                    r.status === o.value
                      ? o.value === "PRESENT"
                        ? "border-secondary bg-secondary text-secondary-foreground"
                        : o.value === "ABSENT"
                          ? "border-destructive bg-destructive text-white"
                          : "border-accent bg-accent text-accent-foreground"
                      : "border-border bg-background hover:bg-muted"
                  )}
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name={`st-${r.studentId}`}
                    value={o.value}
                    checked={r.status === o.value}
                    onChange={() => set(i, { status: o.value, hours: o.value === "RETARD" ? 1 : o.value === "PRESENT" ? 0 : r.hours || defaultHours })}
                  />
                  <span aria-hidden>{o.short}</span>
                  <span className="sr-only">{o.label}</span>
                </label>
              ))}
              {r.status !== "PRESENT" && (
                <label className="ml-2 flex items-center gap-1 text-xs">
                  <span className="sr-only">Heures pour {r.name}</span>
                  <input
                    type="number"
                    min={0}
                    max={12}
                    step={0.5}
                    value={r.hours}
                    onChange={(e) => set(i, { hours: Number(e.target.value) })}
                    className="h-7 w-14 rounded border border-input bg-background px-1 text-right"
                  />
                  h
                </label>
              )}
            </fieldset>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await saveRollCallAction({
                divisionId,
                date,
                session,
                entries: items.map((r) => ({ studentId: r.studentId, status: r.status, hours: r.status === "PRESENT" ? 0 : r.hours })),
              });
              setMsg(res.ok ? { ok: true, text: res.message ?? "Appel enregistré." } : { ok: false, text: res.error });
              if (res.ok) router.refresh();
            })
          }
        >
          {pending ? "Enregistrement…" : "Enregistrer l'appel"}
        </Button>
        <span aria-live="polite" className={msg?.ok ? "text-sm text-secondary" : "text-sm text-destructive"}>
          {msg?.text}
        </span>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">P : présent · A : absent · R : en retard · E : excusé (absence justifiée d&apos;avance).</p>
    </div>
  );
}
