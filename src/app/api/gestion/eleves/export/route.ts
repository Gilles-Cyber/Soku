import { prisma } from "@/lib/prisma";
import { AccessError, requireSchoolMember } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { getActiveYear, toIsoDate } from "@/lib/school/services/common";
import { STUDENT_CSV_COLUMNS, toCsv } from "@/lib/school/csv";

function frDate(d: Date | null) {
  const iso = toIsoDate(d);
  return iso ? iso.split("-").reverse().join("/") : "";
}

/** Export CSV des élèves (année active, éventuellement une classe), ou modèle vide (?modele=1). */
export async function GET(request: Request) {
  let member;
  try {
    member = await requireSchoolMember(PERM.SCOLARITE);
  } catch (e) {
    const status = e instanceof AccessError ? e.status : 500;
    return new Response(status === 401 ? "Non authentifié" : "Accès refusé", { status });
  }
  const url = new URL(request.url);
  const header = [...STUDENT_CSV_COLUMNS];
  const headers = (name: string) => ({
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${name}"`,
    "Cache-Control": "no-store",
  });

  if (url.searchParams.get("modele") === "1") {
    const sample = ["", "MBALLA", "Junior", "M", "15/03/2013", "Yaoundé", "Camerounaise", "non", "6e A", "M. Mballa", "Père", "677123456", ""];
    return new Response(toCsv([header, sample]), { headers: headers("modele-eleves.csv") });
  }

  const year = await getActiveYear(member.schoolId);
  if (!year) return new Response("Aucune année active", { status: 404 });
  const classe = url.searchParams.get("classe");
  if (classe && !/^[A-Za-z0-9_-]{1,64}$/.test(classe)) return new Response("Classe invalide", { status: 400 });

  const enrollments = await prisma.divisionEnrollment.findMany({
    where: {
      schoolId: member.schoolId,
      academicYearId: year.id,
      status: "ACTIVE",
      ...(classe ? { divisionId: classe } : {}),
    },
    include: {
      division: { select: { name: true } },
      student: { include: { guardians: { orderBy: { isPrimary: "desc" }, take: 1 } } },
    },
  });
  enrollments.sort(
    (a, b) =>
      a.division.name.localeCompare(b.division.name, "fr") ||
      `${a.student.lastName} ${a.student.firstNames}`.localeCompare(`${b.student.lastName} ${b.student.firstNames}`, "fr")
  );
  const rows = enrollments.map((e) => {
    const s = e.student;
    const g = s.guardians[0];
    return [
      s.matricule,
      s.lastName,
      s.firstNames,
      s.sex,
      frDate(s.birthDate),
      s.birthPlace ?? "",
      s.nationality,
      e.repeating ? "oui" : "non",
      e.division.name,
      g?.name ?? "",
      g?.relation ?? "",
      g?.phone ?? "",
      g?.whatsapp ?? "",
    ];
  });
  const name = `eleves-${year.name}${classe && enrollments[0] ? `-${enrollments[0].division.name.replace(/[^A-Za-z0-9]+/g, "")}` : ""}.csv`;
  return new Response(toCsv([header, ...rows]), { headers: headers(name) });
}
