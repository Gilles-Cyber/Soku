"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

type Initial = {
  bio: string;
  subjects: string[];
  levels: string[];
  hourlyRate: number;
  city: string | null;
  remote: boolean;
};

export function TutorProfileForm({ initial }: { initial: Initial }) {
  const router = useRouter();
  const [bio, setBio] = useState(initial.bio);
  const [subjects, setSubjects] = useState(initial.subjects.join(", "));
  const [levels, setLevels] = useState(initial.levels.join(", "));
  const [hourlyRate, setHourlyRate] = useState(initial.hourlyRate);
  const [city, setCity] = useState(initial.city ?? "");
  const [remote, setRemote] = useState(initial.remote);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    setLoading(true);
    try {
      const res = await fetch("/api/tutor-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bio, subjects, levels, hourlyRate, city, remote }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Une erreur est survenue.");
        return;
      }
      setSuccess(true);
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
        <CardTitle>Mon profil de répétiteur</CardTitle>
        <CardDescription>Ce profil est visible par les parents dans l&apos;annuaire.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label htmlFor="bio">Présentation</Label>
            <Textarea
              id="bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="min-h-24"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="subjects">Matières (séparées par des virgules)</Label>
              <Input id="subjects" value={subjects} onChange={(e) => setSubjects(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="levels">Niveaux (séparés par des virgules)</Label>
              <Input id="levels" value={levels} onChange={(e) => setLevels(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="hourlyRate">Tarif horaire (€)</Label>
              <Input
                id="hourlyRate"
                type="number"
                min={0}
                value={hourlyRate}
                onChange={(e) => setHourlyRate(Number(e.target.value))}
              />
            </div>
            <div>
              <Label htmlFor="city">Ville</Label>
              <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={remote}
              onChange={(e) => setRemote(e.target.checked)}
              className="h-4 w-4 rounded border-input"
            />
            Disponible à distance
          </label>
          {error && <p className="text-sm text-destructive">{error}</p>}
          {success && <p className="text-sm text-secondary">Profil mis à jour.</p>}
          <Button type="submit" disabled={loading}>
            {loading ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
