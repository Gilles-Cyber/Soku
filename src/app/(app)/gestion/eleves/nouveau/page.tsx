import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { getActiveYear } from "@/lib/school/services/common";
import { createStudentAction } from "@/lib/school/actions/students";
import { ActionForm } from "@/components/gestion/action-form";
import { Field, NoActiveYear, PageHeader } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export const metadata = { title: "Inscrire un élève" };

export default async function NewStudentPage() {
  const member = await requireSchoolPage(PERM.SCOLARITE);
  const year = await getActiveYear(member.schoolId);
  if (!year) return <NoActiveYear canCreate={member.role === "SCHOOL_ADMIN"} />;
  const divisions = await prisma.division.findMany({
    where: { schoolId: member.schoolId, academicYearId: year.id },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Inscrire un élève" description={`Année ${year.name} — le matricule est attribué automatiquement.`} />
      <ActionForm action={createStudentAction} submitLabel="Inscrire l'élève">
        <fieldset className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
          <legend className="px-1 text-sm font-semibold">Identité</legend>
          <Field label="Nom" htmlFor="lastName">
            <Input id="lastName" name="lastName" required maxLength={80} autoComplete="off" />
          </Field>
          <Field label="Prénom(s)" htmlFor="firstNames">
            <Input id="firstNames" name="firstNames" required maxLength={120} autoComplete="off" />
          </Field>
          <Field label="Sexe" htmlFor="sex">
            <Select id="sex" name="sex" required defaultValue="">
              <option value="" disabled>
                Choisir
              </option>
              <option value="M">Masculin</option>
              <option value="F">Féminin</option>
            </Select>
          </Field>
          <Field label="Date de naissance" htmlFor="birthDate">
            <Input id="birthDate" name="birthDate" type="date" />
          </Field>
          <Field label="Lieu de naissance" htmlFor="birthPlace">
            <Input id="birthPlace" name="birthPlace" maxLength={80} />
          </Field>
          <Field label="Nationalité" htmlFor="nationality">
            <Input id="nationality" name="nationality" defaultValue="Camerounaise" maxLength={60} />
          </Field>
        </fieldset>

        <fieldset className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
          <legend className="px-1 text-sm font-semibold">Inscription</legend>
          <Field label="Classe" htmlFor="divisionId" hint="Laisser vide pour inscrire plus tard">
            <Select id="divisionId" name="divisionId" defaultValue="">
              <option value="">— Sans classe —</option>
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" name="repeating" className="h-4 w-4" /> Redoublant
          </label>
        </fieldset>

        <fieldset className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
          <legend className="px-1 text-sm font-semibold">Parent / tuteur (facultatif)</legend>
          <Field label="Nom complet" htmlFor="guardianName">
            <Input id="guardianName" name="guardianName" maxLength={120} />
          </Field>
          <Field label="Lien" htmlFor="guardianRelation">
            <Select id="guardianRelation" name="guardianRelation" defaultValue="Père">
              {["Père", "Mère", "Tuteur", "Tutrice", "Oncle", "Tante", "Grand-parent", "Autre"].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </Field>
          <Field label="Téléphone" htmlFor="guardianPhone" hint="Ex. 6 77 12 34 56 — enregistré au format +237">
            <Input id="guardianPhone" name="guardianPhone" type="tel" inputMode="tel" />
          </Field>
          <Field label="WhatsApp" htmlFor="guardianWhatsapp" hint="Si différent du téléphone">
            <Input id="guardianWhatsapp" name="guardianWhatsapp" type="tel" inputMode="tel" />
          </Field>
          <Field label="Email" htmlFor="guardianEmail">
            <Input id="guardianEmail" name="guardianEmail" type="email" />
          </Field>
        </fieldset>
      </ActionForm>
    </div>
  );
}
