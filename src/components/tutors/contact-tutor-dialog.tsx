"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

export function ContactTutorDialog({ tutorId, tutorName }: { tutorId: string; tutorName: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/tutors/${tutorId}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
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
    <>
      <Button onClick={() => setOpen(true)}>
        <MessageCircle className="h-4 w-4" />
        Contacter
      </Button>
      <Dialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) setSuccess(false);
        }}
      >
        <DialogHeader>
          <DialogTitle>Contacter {tutorName}</DialogTitle>
          <DialogDescription>
            Décrivez le besoin de votre enfant (matière, niveau, disponibilités).
          </DialogDescription>
        </DialogHeader>
        {success ? (
          <p className="rounded-lg bg-secondary/10 p-4 text-sm text-olive-700">
            Votre demande a été envoyée. {tutorName} vous répondra bientôt.
          </p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Ex. Je cherche un soutien en mathématiques pour mon fils en Terminale, disponible le mercredi après-midi."
              className="min-h-28"
              required
            />
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading || !message.trim()}>
              {loading ? "Envoi…" : "Envoyer la demande"}
            </Button>
          </form>
        )}
      </Dialog>
    </>
  );
}
