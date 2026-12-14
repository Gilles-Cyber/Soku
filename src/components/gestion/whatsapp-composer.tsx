"use client";

import { useMemo, useState } from "react";
import { formatCameroonPhone, whatsappLink } from "@/lib/school/phone";

export type Recipient = { studentId: string; student: string; firstNames: string; division: string; guardian: string; phone: string | null };

const TEMPLATES: { label: string; text: string }[] = [
  {
    label: "RÃ©union des parents",
    text: "Bonjour {parent}, l'Ã©tablissement {ecole} vous invite Ã  la rÃ©union des parents d'Ã©lÃ¨ves de la classe de {classe}. Merci de votre prÃ©sence.",
  },
  {
    label: "RÃ©sultats disponibles",
    text: "Bonjour {parent}, les rÃ©sultats de {prenom} ({classe}) sont disponibles. Vous pouvez passer retirer le bulletin au secrÃ©tariat.",
  },
  { label: "Message libre", text: "Bonjour {parent}, " },
];

/**
 * PrÃ©pare des messages WhatsApp individuels (liens wa.me prÃ©remplis, envoyÃ©s depuis le tÃ©lÃ©phone
 * de l'Ã©tablissement â€” aucune API payante). Variables : {parent} {eleve} {prenom} {classe} {ecole}.
 */
export function WhatsappComposer({ recipients, schoolName }: { recipients: Recipient[]; schoolName: string }) {
  const [text, setText] = useState(TEMPLATES[0].text);
  const [sent, setSent] = useState<Set<string>>(new Set());
  const items = useMemo(
    () =>
      recipients.map((r) => {
        const message = text
          .replaceAll("{parent}", r.guardian || "Madame, Monsieur")
          .replaceAll("{eleve}", r.student)
          .replaceAll("{prenom}", r.firstNames)
          .replaceAll("{classe}", r.division)
          .replaceAll("{ecole}", schoolName);
        return { ...r, link: whatsappLink(r.phone, message) };
      }),
    [recipients, text, schoolName]
  );
  const reachable = items.filter((i) => i.link).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {TEMPLATES.map((t) => (
          <button
            key={t.label}
            type="button"
            onClick={() => setText(t.text)}
            className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t.label}
          </button>
        ))}
      </div>
      <div>
        <label htmlFor="wa-text" className="mb-1 block text-sm font-medium">
          Message (variables : {"{parent} {eleve} {prenom} {classe} {ecole}"})
        </label>
        <textarea
          id="wa-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          maxLength={1000}
          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {reachable} parent(s) joignable(s) sur {items.length} Â· {sent.size} ouvert(s)
      </p>
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {items.map((i) => (
          <li key={i.studentId} className="flex flex-col gap-1 px-4 py-2 text-sm sm:flex-row sm:items-center sm:justify-between">
            <span>
              <strong>{i.student}</strong> ({i.division}) â€” {i.guardian || "parent non renseignÃ©"}
              {i.phone && <span className="ml-1 text-xs text-muted-foreground">{formatCameroonPhone(i.phone)}</span>}
            </span>
            {i.link ? (
              <a
                href={i.link}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setSent((s) => new Set(s).add(i.studentId))}
                className={`rounded-lg border px-3 py-1 text-xs font-medium ${sent.has(i.studentId) ? "border-secondary text-secondary" : "border-border hover:bg-muted"}`}
              >
                {sent.has(i.studentId) ? "Ouvert" : "Ouvrir WhatsApp"}
              </a>
            ) : (
              <span className="text-xs text-muted-foreground">Pas de numÃ©ro valide</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
