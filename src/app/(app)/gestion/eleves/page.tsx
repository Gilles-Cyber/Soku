import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { fullName, getActiveYear } from "@/lib/school/services/common";
import { formatCameroonPhone } from "@/lib/school/phone";
import { EmptyState, LinkButton, NoActiveYear, PageHeader, TableWrap, td, th } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Élèves" };

const STATUS_LABEL = { ACTIF: "Actif", SUSPENDU: "Suspendu", EXCLU: "Exclu", PARTI: "Parti", DIPLOME: "Diplômé" } as const;
const LIMIT = 300;

export default async function StudentsPage({ searchParams }: PageProps<"/gestion/eleves">) {
  const member = await requireSchoolPage(PERM.SCOLARITE);
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const classe = typeof sp.classe === "string" ? sp.classe : "";
  const sansClasse = sp.sansclasse === "1";
  const year = await getActiveYear(member.schoolId);
  if (!year) {
    return (
      <div className="mx-auto max-w-6xl">
        <PageHeader title="Élèves" />
        <NoActiveYear canCreate={member.role === "SCHOOL_ADMIN"} />
      </div>
    );
  }

  const where: Prisma.StudentWhereInput = { schoolId: member.schoolId };
  if (q) {
    where.OR = [
      { lastName: { contains: q, mode: "insensitive" } },
      { firstNames: { contains: q, mode: "insensitive" } },
      { matricule: { contains: q, mode: "insensitive" } },
    ];
  }
  if (classe) where.enrollments = { some: { divisionId: classe, academicYearId: year.id, status: "ACTIVE" } };
  if (sansClasse) where.enrollments = { none: { academicYearId: year.id, status: "ACTIVE" } };

  const [students, total, divisions] = await Promise.all([
    prisma.student.findMany({
      where,
      include: {
        enrollments: { where: { academicYearId: year.id }, include: { division: { select: { name: true } } } },
        guardians: { orderBy: { isPrimary: "desc" }, take: 1 },
      },
      orderBy: [{ lastName: "asc" }, { firstNames: "asc" }],
      take: LIMIT,
    }),
    prisma.student.count({ where }),
    prisma.division.findMany({
      where: { schoolId: member.schoolId, academicYearId: year.id },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Élèves"
        description={`${total} élève(s) · année ${year.name}`}
        actions={
          <>
            <LinkButton href="/gestion/eleves/nouveau" variant="default">
              Inscrire un élève
            </LinkButton>
            <LinkButton href="/gestion/eleves/import">Importer (CSV)</LinkButton>
            <LinkButton href="/gestion/eleves/reinscriptions">Réinscriptions</LinkButton>
            <LinkButton href={`/api/gestion/eleves/export${classe ? `?classe=${classe}` : ""}`}>Exporter (CSV)</LinkButton>
          </>
        }
      />

      <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_14rem_auto]" role="search">
        <label htmlFor="q" className="sr-only">
          Rechercher
        </label>
        <Input id="q" name="q" defaultValue={q} placeholder="Nom, prénom ou matricule" />
        <label htmlFor="classe" className="sr-only">
          Classe
        </label>
        <Select id="classe" name="classe" defaultValue={classe}>
          <option value="">Toutes les classes</option>
          {divisions.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="secondary">
          Filtrer
        </Button>
      </form>
      <p className="mb-3 text-xs text-muted-foreground">
        <Link href="/gestion/eleves?sansclasse=1" className="underline">
          Élèves sans classe cette année
        </Link>
      </p>

      {students.length === 0 ? (
        <EmptyState>Aucun élève trouvé.</EmptyState>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Matricule</th>
              <th className={th}>Nom et prénoms</th>
              <th className={th}>Sexe</th>
              <th className={th}>Classe</th>
              <th className={th}>Statut</th>
              <th className={th}>Parent / tuteur</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => {
              const enr = s.enrollments[0];
              const g = s.guardians[0];
              return (
                <tr key={s.id}>
                  <td className={td}>
                    <code>{s.matricule}</code>
                  </td>
                  <td className={td}>
                    <Link href={`/gestion/eleves/${s.id}`} className="font-medium text-primary hover:underline">
                      {fullName(s)}
                    </Link>
                  </td>
                  <td className={td}>{s.sex}</td>
                  <td className={td}>
                    {enr ? (
                      <>
                        {enr.division.name}
                        {enr.status === "WITHDRAWN" && <span className="text-xs text-muted-foreground"> (retiré)</span>}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={td}>
                    <Badge variant={s.status === "ACTIF" ? "secondary" : "warning"}>{STATUS_LABEL[s.status]}</Badge>
                  </td>
                  <td className={td}>
                    {g ? (
                      <>
                        {g.name}
                        {g.phone && <span className="block text-xs text-muted-foreground">{formatCameroonPhone(g.phone)}</span>}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      )}
      {total > LIMIT && (
        <p className="mt-3 text-sm text-muted-foreground">
          {LIMIT} premiers résultats affichés sur {total} : affinez la recherche.
        </p>
      )}
    </div>
  );
}
