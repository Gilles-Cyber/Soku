import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { STUDENT_CSV_COLUMNS } from "@/lib/school/csv";
import { ImportForm } from "@/components/gestion/import-form";
import { LinkButton, PageHeader } from "@/components/gestion/ui";

export const metadata = { title: "Importer des élèves" };

export default async function ImportStudentsPage() {
  await requireSchoolPage(PERM.SCOLARITE);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Importer des élèves (CSV)"
        description="Vérifiez d'abord le fichier : rien n'est enregistré tant que vous ne cliquez pas sur « Importer »."
        actions={<LinkButton href="/api/gestion/eleves/export?modele=1">Télécharger le modèle</LinkButton>}
      />
      <div className="mb-6 rounded-xl border border-border bg-card p-4 text-sm">
        <p className="mb-2 font-semibold">Colonnes reconnues (la première ligne doit contenir les en-têtes)</p>
        <p className="font-mono text-xs leading-relaxed">{STUDENT_CSV_COLUMNS.join(" ; ")}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-muted-foreground">
          <li>Obligatoires : nom, prenoms, sexe (M ou F).</li>
          <li>Dates au format JJ/MM/AAAA. Classe : nom exact d&apos;une classe de l&apos;année active (ex. « 6e A »).</li>
          <li>Matricule vide : attribué automatiquement. Téléphones camerounais (enregistrés en +237).</li>
          <li>Redoublant : oui / non. Les lignes en erreur sont ignorées, les autres importées.</li>
        </ul>
      </div>
      <ImportForm />
    </div>
  );
}
