"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveMarksAction } from "@/lib/school/actions/marks";
import { classStats, formatAverage, formatMark, parseMarkInput, type MarkValue } from "@/lib/school/grading";
import { cn } from "@/lib/utils";

type Row = { studentId: string; matricule: string; name: string; value: MarkValue };
type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

/**
 * Grille de saisie des notes : une ligne par élève, saisie au clavier
 * (Entrée / ↓ : élève suivant, ↑ : précédent), virgule ou point, ABS, NC,
 * enregistrement automatique (après une courte pause ou en quittant la case).
 */
export function MarksGrid({
  divisionSubjectId,
  sequenceId,
  rows,
  editable,
}: {
  divisionSubjectId: string;
  sequenceId: string;
  rows: Row[];
  editable: boolean;
}) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(rows.map((r) => [r.studentId, r.value === null ? "" : formatMark(r.value)]))
  );
  const saved = useRef<Record<string, string>>({ ...values });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<SaveState>("idle");
  const [message, setMessage] = useState<string>("");
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef(false);
  const latest = useRef(values);
  useEffect(() => {
    latest.current = values;
  }, [values]);

  const isDirty = () =>
    Object.entries(latest.current).some(([id, raw]) => raw.trim() !== (saved.current[id] ?? "").trim() && parseMarkInput(raw).ok);

  const flush = useCallback(async () => {
    if (saving.current) return;
    const entries = Object.entries(latest.current)
      .filter(([id, raw]) => raw.trim() !== (saved.current[id] ?? "").trim())
      .filter(([, raw]) => parseMarkInput(raw).ok)
      .map(([studentId, raw]) => ({ studentId, raw: raw.trim() }));
    if (entries.length === 0) return;
    saving.current = true;
    setStatus("saving");
    const res = await saveMarksAction({ divisionSubjectId, sequenceId, entries });
    saving.current = false;
    if (res.ok) {
      for (const e of entries) saved.current[e.studentId] = e.raw;
      setStatus(isDirty() ? "dirty" : "saved");
      setMessage(`${entries.length} note(s) enregistrée(s) à ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`);
    } else {
      setStatus("error");
      setMessage(res.error);
    }
  }, [divisionSubjectId, sequenceId]);

  useEffect(() => {
    if (status !== "dirty") return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 1200);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [values, status, flush]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (isDirty()) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const onChange = (id: string, raw: string) => {
    setValues((v) => ({ ...v, [id]: raw }));
    const parsed = parseMarkInput(raw);
    setErrors((e) => {
      const next = { ...e };
      if (parsed.ok) delete next[id];
      else next[id] = parsed.error;
      return next;
    });
    setStatus("dirty");
  };

  const focusRow = (i: number) => {
    const el = inputs.current[Math.max(0, Math.min(rows.length - 1, i))];
    el?.focus();
    el?.select();
  };

  const numeric = Object.values(values)
    .map((raw) => parseMarkInput(raw))
    .map((p) => (p.ok && typeof p.value === "number" ? p.value : null));
  const stats = classStats(numeric);
  const filled = Object.values(values).filter((v) => v.trim() !== "").length;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
        <span>
          Saisies : <strong>{filled}</strong> / {rows.length}
        </span>
        <span>
          Moyenne : <strong>{formatAverage(stats.average)}</strong>
        </span>
        <span>
          Min / max : {formatAverage(stats.min)} / {formatAverage(stats.max)}
        </span>
        <span>Réussite : {stats.successRate === null ? "—" : `${formatAverage(stats.successRate)} %`}</span>
        <span
          aria-live="polite"
          className={cn(
            "ml-auto text-xs",
            status === "error" ? "text-destructive" : status === "saved" ? "text-secondary" : "text-muted-foreground"
          )}
        >
          {status === "saving" ? "Enregistrement…" : status === "dirty" ? "Modifications non enregistrées" : message}
        </span>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/60 text-left text-xs uppercase text-muted-foreground">
              <th className="w-10 px-3 py-2">#</th>
              <th className="px-3 py-2">Élève</th>
              <th className="w-32 px-3 py-2">Note /20</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const err = errors[r.studentId];
              return (
                <tr key={r.studentId} className="border-t border-border">
                  <td className="px-3 py-1 text-muted-foreground">{i + 1}</td>
                  <td className="px-3 py-1">
                    <label htmlFor={`m-${r.studentId}`} className="block">
                      {r.name}
                      <span className="ml-2 text-xs text-muted-foreground">{r.matricule}</span>
                    </label>
                    {err && (
                      <span id={`e-${r.studentId}`} className="text-xs text-destructive">
                        {err}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-1">
                    <input
                      id={`m-${r.studentId}`}
                      ref={(el) => {
                        inputs.current[i] = el;
                      }}
                      value={values[r.studentId]}
                      onChange={(e) => onChange(r.studentId, e.target.value)}
                      onBlur={() => void flush()}
                      onFocus={(e) => e.target.select()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === "ArrowDown") {
                          e.preventDefault();
                          focusRow(i + 1);
                        } else if (e.key === "ArrowUp") {
                          e.preventDefault();
                          focusRow(i - 1);
                        }
                      }}
                      disabled={!editable}
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={6}
                      aria-invalid={!!err}
                      aria-describedby={err ? `e-${r.studentId}` : undefined}
                      className={cn(
                        "h-10 w-24 rounded-lg border bg-background px-3 text-right text-base tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                        err ? "border-destructive" : "border-input"
                      )}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {editable && (
        <p className="mt-3 text-xs text-muted-foreground">
          Entrée ou ↓ : élève suivant · ↑ : précédent · « ABS » : absent · « NC » : non classé · case vide : note supprimée.
        </p>
      )}
    </div>
  );
}
