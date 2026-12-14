import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM, hasPermission } from "@/lib/school/permissions";
import { formatDateFr, fullName, getActiveYear, toIsoDate } from "@/lib/school/services/common";
import { formatCameroonPhone, whatsappLink } from "@/lib/school/phone";
import { appOrigin } from "@/lib/school/origin";
import {
  addGuardianAction,
  enrollAction,
  linkParentAction,
  linkStudentAccountAction,
  regenerateParentTokenAction,
  removeGuardianAction,
  removeStudentPhotoAction,
  updateStudentAction,
  uploadStudentPhotoAction,
  withdrawAction,
} from "@/lib/school/actions/students";
import { ActionForm } from "@/components/gestion/action-form";
import { ActionButton } from "@/components/gestion/action-button";
import { CopyButton } from "@/components/gestion/copy-button";
import { Field, LinkButton, Notice, PageHeader, SectionTitle } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Fiche élève" };

export default async function StudentPage({ params, searchParams }: PageProps<"/gestion/eleves/[studentId]">) {
  const { studentId } = await params;
  const sp = await searchParams;
  const member = await requireSchoolPage(PERM.SCOLARITE);
  const student = await prisma.student.findFirst({
    where: { id: studentId, schoolId: member.schoolId },
    include: {
      guardians: { orderBy: { isPrimary: "desc" }, include: { user: { select: { email: true } } } },
      user: { select: { email: true } },
      enrollments: { include: { division: true, academicYear: true }, orderBy: { enrolledAt: "desc" } },
    },
  });
  if (!student) notFound();
  const year = await getActiveYear(member.schoolId);
  const current = year ? student.enrollments.find((e) => e.academicYearId === year.id) : undefined;
  const divisions = year
    ? await prisma.division.findMany({
        where: { schoolId: member.schoolId, academicYearId: year.id },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      })
    : [];
  const origin = await appOrigin();
  const portalUrl = `${origin}/p/${student.parentToken}`;
  const primary = student.guardians[0];
  const shareMessage = `Bonjour ${primary?.name ?? ""}, voici le lien pour suivre la scolarité de ${student.firstNames} ${student.lastName} (notes, absences, frais) : ${portalUrl}\nCe lien est personnel : ne le partagez pas.`;
  const shareLink = whatsappLink(primary?.whatsapp ?? primary?.phone, shareMessage);

  return (
    <div className="mx-auto max-w-5xl">
      {sp.cree === "1" && <Notice tone="success">Élève inscrit. Matricule attribué : {student.matricule}.</Notice>}
      <PageHeader
        title={fullName(student)}
        description={
          <>
            Matricule <code>{student.matricule}</code> · {current ? `${current.division.name}${current.repeating ? " (redoublant)" : ""}` : "sans classe cette année"}
          </>
        }
        actions={
          <>
            {current && <LinkButton href={`/imprimer/cartes/${current.divisionId}?eleve=${student.id}`}>Carte scolaire</LinkButton>}
            {current && <LinkButton href={`/imprimer/bulletins/${current.divisionId}?eleve=${student.id}`}>Bulletin</LinkButton>}
            {hasPermission(member.role, "FINANCE") && <LinkButton href={`/finances/eleves/${student.id}`}>Frais & paiements</LinkButton>}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[14rem_1fr]">
        <div className="space-y-3">
          {student.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={student.photoUrl} alt={`Photo de ${fullName(student)}`} className="aspect-[3/4] w-full max-w-56 rounded-xl border border-border object-cover" />
          ) : (
            <div className="flex aspect-[3/4] w-full max-w-56 items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">
              Pas de photo
            </div>
          )}
          <ActionForm action={uploadStudentPhotoAction} submitLabel="Enregistrer la photo" submitSize="sm" submitVariant="outline">
            <input type="hidden" name="studentId" value={student.id} />
            <Field label="Photo (JPEG, PNG, WebP — 2 Mo max.)" htmlFor="photo">
              <Input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required />
            </Field>
          </ActionForm>
          {student.photoUrl && (
            <ActionButton action={removeStudentPhotoAction.bind(null, student.id)} variant="ghost" confirm="Retirer la photo ?">
              Retirer la photo
            </ActionButton>
          )}
        </div>

        <div>
          <ActionForm action={updateStudentAction} submitLabel="Enregistrer la fiche">
            <input type="hidden" name="studentId" value={student.id} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nom" htmlFor="lastName">
                <Input id="lastName" name="lastName" defaultValue={student.lastName} required />
              </Field>
              <Field label="Prénom(s)" htmlFor="firstNames">
                <Input id="firstNames" name="firstNames" defaultValue={student.firstNames} required />
              </Field>
              <Field label="Sexe" htmlFor="sex">
                <Select id="sex" name="sex" defaultValue={student.sex}>
                  <option value="M">Masculin</option>
                  <option value="F">Féminin</option>
                </Select>
              </Field>
              <Field label="Date de naissance" htmlFor="birthDate">
                <Input id="birthDate" name="birthDate" type="date" defaultValue={toIsoDate(student.birthDate)} />
              </Field>
              <Field label="Lieu de naissance" htmlFor="birthPlace">
                <Input id="birthPlace" name="birthPlace" defaultValue={student.birthPlace ?? ""} />
              </Field>
              <Field label="Nationalité" htmlFor="nationality">
                <Input id="nationality" name="nationality" defaultValue={student.nationality} />
              </Field>
              <Field label="Statut" htmlFor="status">
                <Select id="status" name="status" defaultValue={student.status}>
                  <option value="ACTIF">Actif</option>
                  <option value="SUSPENDU">Suspendu</option>
                  <option value="EXCLU">Exclu</option>
                  <option value="PARTI">Parti</option>
                  <option value="DIPLOME">Diplômé</option>
                </Select>
              </Field>
              <Field label="Observations" htmlFor="notes" className="sm:col-span-2">
                <Textarea id="notes" name="notes" rows={2} defaultValue={student.notes ?? ""} maxLength={1000} />
              </Field>
            </div>
          </ActionForm>
        </div>
      </div>

      <SectionTitle>Inscription {year?.name ?? ""}</SectionTitle>
      {year ? (
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="mb-3 text-sm">
            {current ? (
              <>
                Classe actuelle : <strong>{current.division.name}</strong>
                {current.status === "WITHDRAWN" && <Badge variant="warning" className="ml-2">Retiré</Badge>}
              </>
            ) : (
              "Pas encore inscrit dans une classe cette année."
            )}
          </p>
          <ActionForm action={enrollAction} submitLabel={current ? "Changer de classe (transfert)" : "Inscrire dans la classe"} submitSize="sm">
            <input type="hidden" name="studentId" value={student.id} />
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <Field label="Classe" htmlFor="divisionId">
                <Select id="divisionId" name="divisionId" defaultValue={current?.divisionId ?? ""} required>
                  <option value="" disabled>
                    Choisir
                  </option>
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <label className="flex items-center gap-2 pb-2 text-sm">
                <input type="checkbox" name="repeating" defaultChecked={current?.repeating} className="h-4 w-4" /> Redoublant
              </label>
            </div>
          </ActionForm>
          {current?.status === "ACTIVE" && (
            <div className="mt-3">
              <ActionButton
                action={withdrawAction.bind(null, student.id)}
                variant="ghost"
                confirm="Retirer l'élève de sa classe (départ en cours d'année) ? Ses notes sont conservées."
              >
                Retirer de la classe (départ)
              </ActionButton>
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Aucune année active.</p>
      )}

      <SectionTitle>Parents / tuteurs</SectionTitle>
      <div className="grid gap-3 md:grid-cols-2">
        {student.guardians.map((g) => {
          const wa = whatsappLink(g.whatsapp ?? g.phone, `Bonjour ${g.name}, `);
          return (
            <div key={g.id} className="rounded-xl border border-border bg-card p-4 text-sm">
              <p className="font-semibold">
                {g.name} <span className="font-normal text-muted-foreground">· {g.relation}</span>
                {g.isPrimary && <Badge variant="secondary" className="ml-2">Principal</Badge>}
              </p>
              {g.phone && <p>Tél. : {formatCameroonPhone(g.phone)}</p>}
              {g.whatsapp && <p>WhatsApp : {formatCameroonPhone(g.whatsapp)}</p>}
              {g.email && <p>Email : {g.email}</p>}
              <p className="mt-1 text-xs text-muted-foreground">
                {g.user ? `Compte parent lié : ${g.user.email}` : "Aucun compte parent lié"}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {wa && (
                  <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted">
                    Écrire sur WhatsApp
                  </a>
                )}
                <ActionButton action={removeGuardianAction.bind(null, g.id)} variant="ghost" confirm={`Retirer ${g.name} ?`}>
                  Retirer
                </ActionButton>
              </div>
              {!g.user && (
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs font-medium">Lier à un compte parent SOKU</summary>
                  <ActionForm action={linkParentAction} submitLabel="Lier" submitSize="sm" className="mt-2">
                    <input type="hidden" name="guardianId" value={g.id} />
                    <Field label="Email du compte parent" htmlFor={`lp-${g.id}`}>
                      <Input id={`lp-${g.id}`} name="email" type="email" required />
                    </Field>
                  </ActionForm>
                </details>
              )}
            </div>
          );
        })}
      </div>
      <details className="mt-3 rounded-xl border border-border bg-card p-4" open={student.guardians.length === 0}>
        <summary className="cursor-pointer text-sm font-semibold">Ajouter un parent / tuteur</summary>
        <ActionForm action={addGuardianAction} submitLabel="Ajouter" resetOnSuccess className="mt-4">
          <input type="hidden" name="studentId" value={student.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nom complet" htmlFor="g-name">
              <Input id="g-name" name="name" required />
            </Field>
            <Field label="Lien" htmlFor="g-rel">
              <Input id="g-rel" name="relation" required defaultValue="Mère" />
            </Field>
            <Field label="Téléphone" htmlFor="g-phone">
              <Input id="g-phone" name="phone" type="tel" inputMode="tel" />
            </Field>
            <Field label="WhatsApp" htmlFor="g-wa">
              <Input id="g-wa" name="whatsapp" type="tel" inputMode="tel" />
            </Field>
            <Field label="Email" htmlFor="g-email">
              <Input id="g-email" name="email" type="email" />
            </Field>
          </div>
        </ActionForm>
      </details>

      <SectionTitle>Accès des parents sans compte</SectionTitle>
      <div className="rounded-xl border border-border bg-card p-4 text-sm">
        <p className="mb-2 text-muted-foreground">
          Lien personnel en lecture seule (notes, absences, discipline, frais) pour cet élève uniquement. Régénérez-le en cas de fuite : l&apos;ancien lien cesse de fonctionner.
        </p>
        <p className="mb-3 break-all rounded bg-muted px-3 py-2 font-mono text-xs">{portalUrl}</p>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={portalUrl} label="Copier le lien" />
          {shareLink && (
            <a href={shareLink} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted">
              Envoyer par WhatsApp
            </a>
          )}
          <ActionButton
            action={regenerateParentTokenAction.bind(null, student.id)}
            confirm="Générer un nouveau lien ? L'ancien lien ne fonctionnera plus."
          >
            Régénérer le lien
          </ActionButton>
        </div>
      </div>

      <SectionTitle>Compte élève SOKU</SectionTitle>
      <div className="rounded-xl border border-border bg-card p-4 text-sm">
        <p className="mb-3">{student.user ? `Lié au compte ${student.user.email}.` : "Aucun compte élève lié (facultatif)."}</p>
        <ActionForm action={linkStudentAccountAction} submitLabel={student.user ? "Modifier" : "Lier le compte"} submitSize="sm">
          <input type="hidden" name="studentId" value={student.id} />
          <Field label="Email du compte élève (vide pour délier)" htmlFor="sa-email">
            <Input id="sa-email" name="email" type="email" defaultValue={student.user?.email ?? ""} />
          </Field>
        </ActionForm>
      </div>

      {student.enrollments.length > 0 && (
        <>
          <SectionTitle>Historique</SectionTitle>
          <ul className="space-y-1 text-sm">
            {student.enrollments.map((e) => (
              <li key={e.id}>
                {e.academicYear.name} : {e.division.name}
                {e.repeating ? " (redoublant)" : ""} — inscrit le {formatDateFr(e.enrolledAt)}
                {e.status === "WITHDRAWN" ? `, retiré le ${formatDateFr(e.leftAt)}` : ""}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-8 text-sm">
        <Link href="/gestion/eleves" className="text-primary underline">
          ← Retour à la liste
        </Link>
      </p>
    </div>
  );
}
