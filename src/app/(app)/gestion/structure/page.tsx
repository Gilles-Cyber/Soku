import { Lock, LockOpen } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { formatDateFr, toIsoDate } from "@/lib/school/services/common";
import {
  activateYearAction,
  createAcademicYearAction,
  deleteLevelAction,
  saveLevelAction,
  saveSubjectAction,
  seedDefaultLevelsAction,
  toggleSequenceLockAction,
  updateSequenceAction,
} from "@/lib/school/actions/structure";
import { ActionForm } from "@/components/gestion/action-form";
import { ActionButton } from "@/components/gestion/action-button";
import { EmptyState, Field, LinkButton, PageHeader, SectionTitle, TableWrap, td, th } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Année scolaire & matières" };

export default async function StructurePage() {
  const member = await requireSchoolPage(PERM.STRUCTURE);
  const [years, levels, subjects] = await Promise.all([
    prisma.academicYear.findMany({
      where: { schoolId: member.schoolId },
      orderBy: { startDate: "desc" },
      include: {
        terms: { orderBy: { number: "asc" } },
        sequences: { orderBy: { number: "asc" }, include: { term: true } },
        _count: { select: { divisions: true } },
      },
    }),
    prisma.level.findMany({ where: { schoolId: member.schoolId }, orderBy: { order: "asc" }, include: { _count: { select: { divisions: true } } } }),
    prisma.subject.findMany({ where: { schoolId: member.schoolId }, orderBy: [{ group: "asc" }, { order: "asc" }] }),
  ]);
  const active = years.find((y) => y.isActive);
  const now = new Date();
  const suggested = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Année scolaire & matières"
        description="Années, trimestres et séquences, niveaux et matières de l'établissement."
        actions={<LinkButton href="/gestion/parametres">Paramètres de l&apos;établissement</LinkButton>}
      />

      <SectionTitle>Années scolaires</SectionTitle>
      {years.length > 0 ? (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Année</th>
              <th className={th}>Période</th>
              <th className={th}>Classes</th>
              <th className={th}>Statut</th>
            </tr>
          </thead>
          <tbody>
            {years.map((y) => (
              <tr key={y.id}>
                <td className={td}>{y.name}</td>
                <td className={td}>
                  {formatDateFr(y.startDate)} – {formatDateFr(y.endDate)}
                </td>
                <td className={td}>{y._count.divisions}</td>
                <td className={td}>
                  {y.isActive ? (
                    <Badge variant="secondary">Active</Badge>
                  ) : (
                    <ActionButton action={activateYearAction.bind(null, y.id)} confirm={`Activer l'année ${y.name} ?`}>
                      Activer
                    </ActionButton>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      ) : (
        <EmptyState>Créez la première année scolaire pour commencer (les 3 trimestres et 6 séquences sont créés automatiquement).</EmptyState>
      )}

      <details className="mt-4 rounded-xl border border-border bg-card p-4">
        <summary className="cursor-pointer text-sm font-semibold">Nouvelle année scolaire</summary>
        <ActionForm action={createAcademicYearAction} submitLabel="Créer l'année" resetOnSuccess className="mt-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Nom" htmlFor="y-name" hint="Format 2026-2027">
              <Input id="y-name" name="name" required defaultValue={`${suggested}-${suggested + 1}`} pattern="\d{4}-\d{4}" />
            </Field>
            <Field label="Début" htmlFor="y-start">
              <Input id="y-start" name="startDate" type="date" required defaultValue={`${suggested}-09-07`} />
            </Field>
            <Field label="Fin" htmlFor="y-end">
              <Input id="y-end" name="endDate" type="date" required defaultValue={`${suggested + 1}-06-30`} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="makeActive" className="h-4 w-4" /> En faire l&apos;année active
          </label>
        </ActionForm>
      </details>

      {active && (
        <>
          <SectionTitle>Séquences {active.name}</SectionTitle>
          <p className="mb-3 text-sm text-muted-foreground">
            Une séquence verrouillée ne peut plus être modifiée par les enseignants (la direction garde la main).
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {active.sequences.map((s) => (
              <div key={s.id} className="rounded-xl border border-border bg-card p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">
                    {s.name} <span className="font-normal text-muted-foreground">· {s.term.name}</span>
                  </p>
                  <ActionButton
                    action={toggleSequenceLockAction.bind(null, s.id, !s.locked)}
                    variant={s.locked ? "secondary" : "outline"}
                  >
                    {s.locked ? (
                      <>
                        <Lock className="h-3.5 w-3.5" aria-hidden /> Verrouillée — déverrouiller
                      </>
                    ) : (
                      <>
                        <LockOpen className="h-3.5 w-3.5" aria-hidden /> Verrouiller
                      </>
                    )}
                  </ActionButton>
                </div>
                <ActionForm action={updateSequenceAction} submitLabel="Enregistrer" submitSize="sm" submitVariant="outline">
                  <input type="hidden" name="sequenceId" value={s.id} />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <Field label="Nom" htmlFor={`sn-${s.id}`}>
                      <Input id={`sn-${s.id}`} name="name" defaultValue={s.name} required />
                    </Field>
                    <Field label="Début" htmlFor={`ss-${s.id}`}>
                      <Input id={`ss-${s.id}`} name="startDate" type="date" defaultValue={toIsoDate(s.startDate)} />
                    </Field>
                    <Field label="Fin" htmlFor={`se-${s.id}`}>
                      <Input id={`se-${s.id}`} name="endDate" type="date" defaultValue={toIsoDate(s.endDate)} />
                    </Field>
                  </div>
                </ActionForm>
              </div>
            ))}
          </div>
        </>
      )}

      <SectionTitle>Niveaux</SectionTitle>
      {levels.length === 0 && (
        <div className="mb-3">
          <ActionButton action={seedDefaultLevelsAction} variant="secondary" size="default">
            Créer les niveaux 6e → Tle
          </ActionButton>
        </div>
      )}
      {levels.length > 0 && (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Ordre</th>
              <th className={th}>Niveau</th>
              <th className={th}>Cycle</th>
              <th className={th}>Classes</th>
              <th className={th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {levels.map((l) => (
              <tr key={l.id}>
                <td className={td}>{l.order}</td>
                <td className={td}>{l.name}</td>
                <td className={td}>{l.cycle ?? "—"}</td>
                <td className={td}>{l._count.divisions}</td>
                <td className={td}>
                  {l._count.divisions === 0 && (
                    <ActionButton action={deleteLevelAction.bind(null, l.id)} confirm={`Supprimer le niveau ${l.name} ?`} variant="ghost">
                      Supprimer
                    </ActionButton>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <details className="mt-4 rounded-xl border border-border bg-card p-4">
        <summary className="cursor-pointer text-sm font-semibold">Ajouter ou renommer un niveau</summary>
        <ActionForm action={saveLevelAction} submitLabel="Enregistrer le niveau" resetOnSuccess className="mt-4">
          <Field label="Niveau à modifier" htmlFor="l-id" hint="Laisser « Nouveau niveau » pour en créer un.">
            <Select id="l-id" name="levelId" defaultValue="">
              <option value="">Nouveau niveau</option>
              {levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Nom" htmlFor="l-name" hint="Ex. 1ère, Form 1">
              <Input id="l-name" name="name" required maxLength={30} />
            </Field>
            <Field label="Ordre" htmlFor="l-order">
              <Input id="l-order" name="order" type="number" min={0} max={100} defaultValue={levels.length + 1} required />
            </Field>
            <Field label="Cycle" htmlFor="l-cycle">
              <Input id="l-cycle" name="cycle" placeholder="Premier cycle" />
            </Field>
          </div>
        </ActionForm>
      </details>

      <SectionTitle>Matières</SectionTitle>
      {subjects.length > 0 ? (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Code</th>
              <th className={th}>Matière</th>
              <th className={th}>Groupe (bulletin)</th>
              <th className={th}>Ordre</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((s) => (
              <tr key={s.id}>
                <td className={td}>
                  <code>{s.code}</code>
                </td>
                <td className={td}>{s.name}</td>
                <td className={td}>{s.group ?? "—"}</td>
                <td className={td}>{s.order}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      ) : (
        <EmptyState>Aucune matière. Ajoutez les matières enseignées.</EmptyState>
      )}
      <details className="mt-4 rounded-xl border border-border bg-card p-4">
        <summary className="cursor-pointer text-sm font-semibold">Ajouter ou modifier une matière</summary>
        <ActionForm action={saveSubjectAction} submitLabel="Enregistrer la matière" resetOnSuccess className="mt-4">
          <Field label="Matière à modifier" htmlFor="s-id" hint="Laisser « Nouvelle matière » pour en créer une.">
            <Select id="s-id" name="subjectId" defaultValue="">
              <option value="">Nouvelle matière</option>
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.code} — {sub.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-4">
            <Field label="Code" htmlFor="s-code" hint="Ex. MATH">
              <Input id="s-code" name="code" required maxLength={12} />
            </Field>
            <Field label="Nom" htmlFor="s-name" className="sm:col-span-2">
              <Input id="s-name" name="name" required maxLength={80} />
            </Field>
            <Field label="Ordre" htmlFor="s-order">
              <Input id="s-order" name="order" type="number" min={0} max={100} defaultValue={subjects.length + 1} />
            </Field>
            <Field label="Groupe" htmlFor="s-group" className="sm:col-span-4" hint="Ex. Matières scientifiques — regroupe les lignes du bulletin">
              <Input id="s-group" name="group" maxLength={60} />
            </Field>
          </div>
        </ActionForm>
      </details>
    </div>
  );
}
