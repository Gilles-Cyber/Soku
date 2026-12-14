import { prisma } from "@/lib/prisma";
import { AccessError, ValidationError, type SchoolMember } from "@/lib/school/member";
import { parseMarkInput, type MarkValue } from "@/lib/school/grading";
import { assertPerm, divisionStudents } from "@/lib/school/services/common";

/**
 * Charge une matière de classe pour la saisie des notes, en vérifiant :
 *  - qu'elle appartient à l'école du membre (sinon 404) ;
 *  - qu'un enseignant n'accède qu'aux matières qui lui sont attribuées.
 */
export async function getDivisionSubjectForMarks(member: SchoolMember, divisionSubjectId: string) {
  assertPerm(member, "MARKS");
  const ds = await prisma.divisionSubject.findFirst({
    where: { id: divisionSubjectId, schoolId: member.schoolId },
    include: {
      subject: true,
      teacher: { select: { id: true, name: true } },
      division: { include: { academicYear: true, level: true } },
    },
  });
  if (!ds) throw new AccessError("Matière introuvable.", 404);
  if (member.role === "TEACHER" && ds.teacherId !== member.id) {
    throw new AccessError("Cette matière ne vous est pas attribuée.");
  }
  return ds;
}

export function markToValue(m: { kind: "NOTE" | "ABS" | "NC"; value: number | null } | undefined): MarkValue {
  if (!m) return null;
  if (m.kind === "ABS") return "ABS";
  if (m.kind === "NC") return "NC";
  return m.value;
}

export async function getMarksGrid(member: SchoolMember, divisionSubjectId: string, sequenceId: string) {
  const ds = await getDivisionSubjectForMarks(member, divisionSubjectId);
  const sequence = await prisma.sequence.findFirst({
    where: { id: sequenceId, schoolId: member.schoolId, academicYearId: ds.division.academicYearId },
  });
  if (!sequence) throw new AccessError("Séquence introuvable.", 404);
  const students = await divisionStudents(ds.divisionId);
  const marks = await prisma.mark.findMany({
    where: { sequenceId, subjectId: ds.subjectId, studentId: { in: students.map((s) => s.id) } },
  });
  const byStudent = new Map(marks.map((m) => [m.studentId, m]));
  return {
    ds,
    sequence,
    editable: !sequence.locked || member.role === "SCHOOL_ADMIN",
    rows: students.map((s) => ({
      studentId: s.id,
      matricule: s.matricule,
      name: `${s.lastName} ${s.firstNames}`,
      value: markToValue(byStudent.get(s.id)),
    })),
  };
}

/**
 * Enregistre (upsert) les notes d'une matière pour une séquence. Une saisie vide supprime la note.
 * Refuse : autre école, matière non attribuée (enseignant), séquence verrouillée (hors direction),
 * élève non inscrit dans la classe.
 */
export async function saveMarks(
  member: SchoolMember,
  input: { divisionSubjectId: string; sequenceId: string; entries: { studentId: string; raw: string }[] }
) {
  const ds = await getDivisionSubjectForMarks(member, input.divisionSubjectId);
  const sequence = await prisma.sequence.findFirst({
    where: { id: input.sequenceId, schoolId: member.schoolId, academicYearId: ds.division.academicYearId },
  });
  if (!sequence) throw new AccessError("Séquence introuvable.", 404);
  if (sequence.locked && member.role !== "SCHOOL_ADMIN") {
    throw new ValidationError(`La ${sequence.name} est verrouillée : seule la direction peut modifier les notes.`);
  }

  const enrolled = await prisma.divisionEnrollment.findMany({
    where: { divisionId: ds.divisionId, status: "ACTIVE", studentId: { in: input.entries.map((e) => e.studentId) } },
    select: { studentId: true },
  });
  const allowed = new Set(enrolled.map((e) => e.studentId));

  const parsed = input.entries.map((e) => {
    if (!allowed.has(e.studentId)) throw new AccessError("Élève non inscrit dans cette classe.");
    const p = parseMarkInput(e.raw);
    if (!p.ok) throw new ValidationError(p.error);
    return { studentId: e.studentId, value: p.value };
  });

  await prisma.$transaction(
    parsed.map(({ studentId, value }) => {
      const where = {
        studentId_sequenceId_subjectId: { studentId, sequenceId: sequence.id, subjectId: ds.subjectId },
      };
      if (value === null) {
        return prisma.mark.deleteMany({ where: { studentId, sequenceId: sequence.id, subjectId: ds.subjectId } });
      }
      const data = {
        kind: value === "ABS" ? ("ABS" as const) : value === "NC" ? ("NC" as const) : ("NOTE" as const),
        value: typeof value === "number" ? value : null,
        enteredById: member.id,
        divisionSubjectId: ds.id,
      };
      return prisma.mark.upsert({
        where,
        create: { ...data, schoolId: member.schoolId, studentId, sequenceId: sequence.id, subjectId: ds.subjectId },
        update: data,
      });
    })
  );
  return { saved: parsed.length };
}

/** Matières attribuées (enseignant) ou toutes les matières de l'année active (direction). */
export async function listMarkableSubjects(member: SchoolMember, academicYearId: string) {
  assertPerm(member, "MARKS");
  return prisma.divisionSubject.findMany({
    where: {
      schoolId: member.schoolId,
      division: { academicYearId },
      ...(member.role === "TEACHER" ? { teacherId: member.id } : {}),
    },
    include: { subject: true, division: true, teacher: { select: { name: true } } },
    orderBy: [{ division: { name: "asc" } }, { subject: { order: "asc" } }],
  });
}
