import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { fullName, getActiveYear } from "@/lib/school/services/common";
import { WhatsappComposer, type Recipient } from "@/components/gestion/whatsapp-composer";
import { NoActiveYear, PageHeader } from "@/components/gestion/ui";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Messages WhatsApp" };

export default async function WhatsappPage({ searchParams }: PageProps<"/gestion/communication/whatsapp">) {
  const member = await requireSchoolPage(PERM.COMMUNICATION);
  const year = await getActiveYear(member.schoolId);
  if (!year) return <NoActiveYear canCreate={member.role === "SCHOOL_ADMIN"} />;
  const sp = await searchParams;
  const divisions = await prisma.division.findMany({
    where: { schoolId: member.schoolId, academicYearId: year.id },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  const classe = typeof sp.classe === "string" && divisions.some((d) => d.id === sp.classe) ? sp.classe : divisions[0]?.id;
  const [school, enrollments] = await Promise.all([
    prisma.school.findUniqueOrThrow({ where: { id: member.schoolId }, select: { name: true } }),
    classe
      ? prisma.divisionEnrollment.findMany({
          where: { divisionId: classe, status: "ACTIVE", schoolId: member.schoolId },
          include: { division: { select: { name: true } }, student: { include: { guardians: { orderBy: { isPrimary: "desc" }, take: 1 } } } },
        })
      : [],
  ]);
  const recipients: Recipient[] = enrollments
    .map((e) => ({
      studentId: e.studentId,
      student: fullName(e.student),
      firstNames: e.student.firstNames,
      division: e.division.name,
      guardian: e.student.guardians[0]?.name ?? "",
      phone: e.student.guardians[0]?.whatsapp ?? e.student.guardians[0]?.phone ?? null,
    }))
    .sort((a, b) => a.student.localeCompare(b.student, "fr"));

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Préparer les messages WhatsApp"
        description="Chaque lien ouvre WhatsApp avec le message prérempli pour le parent : vous l'envoyez depuis le téléphone de l'établissement."
      />
      <form className="mb-4 flex items-end gap-2">
        <div>
          <label htmlFor="classe" className="mb-1 block text-sm font-medium">
            Classe
          </label>
          <Select id="classe" name="classe" defaultValue={classe} className="w-48">
            {divisions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </div>
        <Button type="submit" variant="outline">
          Afficher
        </Button>
      </form>
      <WhatsappComposer key={classe} recipients={recipients} schoolName={school.name} />
    </div>
  );
}
