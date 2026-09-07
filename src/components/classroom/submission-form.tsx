"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCelebration } from "@/components/gamification/celebration-provider";

type GamificationResult = {
  xpAwarded: number;
  leveledUp: boolean;
  streakDays: number | null;
  achievementsUnlocked: { title: string; description: string }[];
};

export function SubmissionForm({
  assignmentId,
  initialText,
  submitted,
}: {
  assignmentId: string;
  initialText: string;
  submitted: boolean;
}) {
  const router = useRouter();
  const { celebrate } = useCelebration();
  const [text, setText] = useState(initialText);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GamificationResult | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/assignments/${assignmentId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ textContent: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Une erreur est survenue.");
        return;
      }
      if (data.gamification) {
        setResult(data.gamification);
        celebrate({ intensity: data.gamification.achievementsUnlocked.length > 0 ? 0.9 : 0.5 });
      }
      router.refresh();
    } catch {
      setError("Impossible de contacter le serveur.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{submitted ? "Votre rendu" : "Rendre le devoir"}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-3">
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Rédigez votre réponse ici…"
            className="min-h-32"
          />
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={loading || !text.trim()}>
            {loading ? "Envoi…" : submitted ? "Mettre à jour mon rendu" : "Envoyer"}
          </Button>
        </form>

        {result && (
          <div className="mt-4 space-y-2 rounded-xl bg-gradient-soku p-4 text-sm text-white">
            <p className="flex items-center gap-2 font-medium">
              <Sparkles className="h-4 w-4" />+{result.xpAwarded} XP
              {result.leveledUp ? " · Niveau supérieur !" : ""}
            </p>
            {result.streakDays !== null && result.streakDays > 1 && (
              <p className="flex items-center gap-2 text-white/90">
                <Flame className="h-4 w-4" />
                Série de {result.streakDays} jours
              </p>
            )}
            {result.achievementsUnlocked.map((a) => (
              <p key={a.title} className="text-white/90">
                🏆 Succès débloqué : <span className="font-semibold">{a.title}</span>
              </p>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
