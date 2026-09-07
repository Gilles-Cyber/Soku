"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCelebration } from "@/components/gamification/celebration-provider";

export function GradeRow({
  submissionId,
  studentName,
  textContent,
  late,
  pointsPossible,
  existingScore,
  existingFeedback,
}: {
  submissionId: string;
  studentName: string;
  textContent: string;
  late: boolean;
  pointsPossible: number;
  existingScore: number | null;
  existingFeedback: string | null;
}) {
  const router = useRouter();
  const { celebrate } = useCelebration();
  const [score, setScore] = useState(existingScore?.toString() ?? "");
  const [feedback, setFeedback] = useState(existingFeedback ?? "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSave() {
    if (score === "") return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/submissions/${submissionId}/grade`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ score: Number(score), feedback }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Une erreur est survenue.");
        return;
      }
      celebrate({ intensity: 0.4 });
      router.refresh();
    } catch {
      setError("Impossible de contacter le serveur.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-medium text-foreground">{studentName}</p>
        {late && <span className="text-xs font-medium text-destructive">En retard</span>}
      </div>
      <p className="mb-3 whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm text-foreground">
        {textContent}
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Note (/{pointsPossible})
          </label>
          <Input
            type="number"
            min={0}
            max={pointsPossible}
            value={score}
            onChange={(e) => setScore(e.target.value)}
            className="w-24"
          />
        </div>
        <div className="min-w-48 flex-1">
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Commentaire (optionnel)
          </label>
          <Textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            className="min-h-10"
            rows={1}
          />
        </div>
        <Button size="sm" onClick={onSave} disabled={loading || score === ""}>
          <Check className="h-3.5 w-3.5" />
          {existingScore !== null ? "Mettre à jour" : "Noter"}
        </Button>
      </div>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}
