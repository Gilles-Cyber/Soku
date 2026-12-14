import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { parseThresholds } from "@/lib/school/grading";
import { saveSchoolSettingsAction, uploadSchoolLogoAction } from "@/lib/school/actions/structure";
import { ActionForm } from "@/components/gestion/action-form";
import { Field, LinkButton, PageHeader, SectionTitle } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const metadata = { title: "Paramètres de l'établissement" };

export default async function SchoolSettingsPage() {
  const member = await requireSchoolPage(PERM.STRUCTURE);
  const school = await prisma.school.findUniqueOrThrow({ where: { id: member.schoolId } });
  const scale = parseThresholds(school.appreciationScale);
  const rows = [...scale, ...Array.from({ length: Math.max(0, 8 - scale.length) }, () => ({ min: 0, label: "" }))];

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Paramètres de l'établissement"
        description="En-têtes des documents, matricules, libellés et barème des appréciations."
        actions={<LinkButton href="/admin/school">Nom et adresse</LinkButton>}
      />

      <ActionForm action={saveSchoolSettingsAction} submitLabel="Enregistrer les paramètres">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="En-tête gauche (bulletins, reçus)" htmlFor="hl" hint="Une ligne par retour à la ligne">
            <Textarea id="hl" name="headerLeft" rows={3} defaultValue={school.headerLeft} maxLength={400} />
          </Field>
          <Field label="En-tête droit (sous le nom de l'école)" htmlFor="hr" hint="Ex. Ministère des Enseignements Secondaires">
            <Textarea id="hr" name="headerRight" rows={3} defaultValue={school.headerRight ?? ""} maxLength={400} />
          </Field>
          <Field label="Téléphone" htmlFor="ph">
            <Input id="ph" name="phone" type="tel" defaultValue={school.phone ?? ""} placeholder="6 77 12 34 56" />
          </Field>
          <Field label="Email" htmlFor="em">
            <Input id="em" name="email" type="email" defaultValue={school.email ?? ""} />
          </Field>
          <Field label="Ville" htmlFor="city">
            <Input id="city" name="city" defaultValue={school.city ?? ""} />
          </Field>
          <Field label="Préfixe des matricules" htmlFor="mp" hint="Ex. LDS → LDS260001 (8 caractères max)">
            <Input id="mp" name="matriculePrefix" defaultValue={school.matriculePrefix} maxLength={8} pattern="[A-Za-z0-9]{0,8}" />
          </Field>
          <Field label="Libellé des trimestres" htmlFor="tl" hint="Ex. Term pour un établissement anglophone">
            <Input id="tl" name="termLabel" defaultValue={school.termLabel} required />
          </Field>
          <Field label="Libellé des séquences" htmlFor="sl">
            <Input id="sl" name="sequenceLabel" defaultValue={school.sequenceLabel} required />
          </Field>
        </div>

        <fieldset className="rounded-xl border border-border p-4">
          <legend className="px-1 text-sm font-semibold">Barème des appréciations (note minimale → appréciation)</legend>
          <div className="grid gap-2">
            {rows.map((t, i) => (
              <div key={i} className="grid grid-cols-[6rem_1fr] gap-2">
                <Input
                  aria-label={`Seuil ${i + 1} (note minimale)`}
                  name="scaleMin"
                  type="number"
                  step="0.01"
                  min={0}
                  max={20}
                  defaultValue={t.label ? t.min : ""}
                />
                <Input aria-label={`Appréciation ${i + 1}`} name="scaleLabel" defaultValue={t.label} maxLength={40} />
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Laissez une ligne vide pour la supprimer.</p>
        </fieldset>
      </ActionForm>

      <SectionTitle>Logo</SectionTitle>
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
        {school.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={school.logoUrl} alt="Logo actuel" className="h-20 w-20 rounded object-contain" />
        ) : (
          <p className="text-sm text-muted-foreground">Aucun logo.</p>
        )}
        <ActionForm action={uploadSchoolLogoAction} submitLabel="Téléverser le logo" submitSize="sm">
          <Field label="Image (JPEG, PNG ou WebP, 2 Mo max.)" htmlFor="logo">
            <Input id="logo" name="logo" type="file" accept="image/jpeg,image/png,image/webp" required />
          </Field>
        </ActionForm>
      </div>
    </div>
  );
}
