import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AccessError, ValidationError, type SchoolMember } from "@/lib/school/member";
import { findTeacherConflicts } from "@/lib/school/timetable";
import { dayLabel } from "@/lib/school/timetable";
import {
  assertPerm,
  getDivisionForMember,
  parseIsoDate,
  requireActiveYear,
} from "@/lib/school/services/common";
import type { disciplineSchema, rollCallSchema, timetableSlotSchema } from "@/lib/validators/school";

// ---------------- Présences ----------------

/**
 * Enregistre l'appel d'une classe pour une date et une séance. Seuls les élèves non présents
 * sont stockés ; refaire l'appel remplace le précédent. Enseignant : uniquement ses classes.
 */
export async function saveRollCall(member: SchoolMember, input: z.infer<typeof rollCallSchema>) {
  assertPerm(member, "ATTENDANCE");
  const division = await getDivisionForMember(member, input.divisionId, "attendance");
  const date = parseIsoDate(input.date);
  if (date.getTime() > Date.now() + 24 * 3600 * 1000) throw new ValidationError("Impossible de faire l'appel d'une date future.");

  const enrolled = await prisma.divisionEnrollment.findMany({
    where: { divisionId: division.id, status: "ACTIVE" },
    select: { studentId: true },
  });
  const allowed = new Set(enrolled.map((e) => e.studentId));
  for (const e of input.entries) {
    if (!allowed.has(e.studentId)) throw new AccessError("Élève non inscrit dans cette classe.");
  }

  return prisma.$transaction(async (tx) => {
    const call = await tx.attendanceCall.upsert({
      where: { divisionId_date_session: { divisionId: division.id, date, session: input.session } },
      create: { schoolId: member.schoolId, divisionId: division.id, date, session: input.session, takenById: member.id },
      update: { takenById: member.id },
    });
    const previous = await tx.attendanceRecord.findMany({ where: { callId: call.id } });
    const prevByStudent = new Map(previous.map((p) => [p.studentId, p]));
    await tx.attendanceRecord.deleteMany({ where: { callId: call.id } });
    const absent = input.entries.filter((e) => e.status !== "PRESENT");
    if (absent.length > 0) {
      await tx.attendanceRecord.createMany({
        data: absent.map((e) => {
          const prev = prevByStudent.get(e.studentId);
          // Une justification déjà saisie est conservée si le statut ne change pas.
          const keep = prev && prev.status === e.status;
          return {
            schoolId: member.schoolId,
            callId: call.id,
            studentId: e.studentId,
            divisionId: division.id,
            date,
            session: input.session,
            status: e.status,
            hours: e.hours,
            justified: e.status === "EXCUSE" ? true : keep ? prev.justified : false,
            justification: keep ? prev.justification : null,
            justifiedAt: keep ? prev.justifiedAt : null,
            justifiedById: keep ? prev.justifiedById : null,
            recordedById: member.id,
          };
        }),
      });
    }
    return { absent: absent.length };
  });
}

export async function justifyAbsence(member: SchoolMember, recordId: string, justification: string) {
  assertPerm(member, "ATTENDANCE_ADMIN");
  const res = await prisma.attendanceRecord.updateMany({
    where: { id: recordId, schoolId: member.schoolId, status: { in: ["ABSENT", "RETARD"] } },
    data: { justified: true, justification, justifiedAt: new Date(), justifiedById: member.id },
  });
  if (res.count === 0) throw new AccessError("Absence introuvable.", 404);
}

/** Élèves les plus absents (heures non justifiées puis totales) sur l'année active. */
export async function mostAbsentStudents(schoolId: string, academicYearId: string, take = 10) {
  const year = await prisma.academicYear.findFirstOrThrow({ where: { id: academicYearId, schoolId } });
  const grouped = await prisma.attendanceRecord.groupBy({
    by: ["studentId", "justified"],
    where: { schoolId, status: { in: ["ABSENT", "EXCUSE"] }, date: { gte: year.startDate, lte: year.endDate } },
    _sum: { hours: true },
  });
  const totals = new Map<string, { justified: number; unjustified: number }>();
  for (const g of grouped) {
    const t = totals.get(g.studentId) ?? { justified: 0, unjustified: 0 };
    if (g.justified) t.justified += g._sum.hours ?? 0;
    else t.unjustified += g._sum.hours ?? 0;
    totals.set(g.studentId, t);
  }
  const top = [...totals.entries()]
    .sort((a, b) => b[1].unjustified - a[1].unjustified || b[1].justified + b[1].unjustified - (a[1].justified + a[1].unjustified))
    .slice(0, take);
  const students = await prisma.student.findMany({
    where: { id: { in: top.map(([id]) => id) }, schoolId },
    include: {
      enrollments: { where: { academicYearId }, include: { division: { select: { name: true } } } },
      guardians: { orderBy: { isPrimary: "desc" }, take: 1 },
    },
  });
  return top.flatMap(([id, t]) => {
    const s = students.find((x) => x.id === id);
    if (!s) return [];
    return [{ student: s, division: s.enrollments[0]?.division.name ?? "—", guardian: s.guardians[0] ?? null, ...t }];
  });
}

// ---------------- Discipline ----------------

export async function createDisciplineRecord(member: SchoolMember, input: z.infer<typeof disciplineSchema>) {
  assertPerm(member, "DISCIPLINE");
  const year = await requireActiveYear(member.schoolId);
  const student = await prisma.student.findFirst({ where: { id: input.studentId, schoolId: member.schoolId } });
  if (!student) throw new AccessError("Élève introuvable.", 404);
  return prisma.disciplineRecord.create({
    data: {
      schoolId: member.schoolId,
      studentId: student.id,
      academicYearId: year.id,
      type: input.type,
      reason: input.reason,
      date: parseIsoDate(input.date),
      startDate: input.startDate ? parseIsoDate(input.startDate) : null,
      endDate: input.endDate ? parseIsoDate(input.endDate) : null,
      hours: input.hours ?? null,
      decidedBy: input.decidedBy,
      recordedById: member.id,
    },
  });
}

export async function deleteDisciplineRecord(member: SchoolMember, id: string) {
  assertPerm(member, "DISCIPLINE");
  const res = await prisma.disciplineRecord.deleteMany({ where: { id, schoolId: member.schoolId } });
  if (res.count === 0) throw new AccessError("Sanction introuvable.", 404);
}

export const DISCIPLINE_LABEL = {
  AVERTISSEMENT: "Avertissement",
  BLAME: "Blâme",
  CONSIGNE: "Retenue / consigne",
  EXCLUSION_TEMPORAIRE: "Exclusion temporaire",
  EXCLUSION_DEFINITIVE: "Exclusion définitive",
} as const;

// ---------------- Emploi du temps ----------------

/** Ajoute un créneau ; refuse si l'enseignant a déjà cours sur un horaire qui chevauche. */
export async function addTimetableSlot(member: SchoolMember, input: z.infer<typeof timetableSlotSchema>) {
  assertPerm(member, "TIMETABLE_EDIT");
  const division = await getDivisionForMember(member, input.divisionId, "read");
  let teacherId: string | null = null;
  if (input.divisionSubjectId) {
    const ds = await prisma.divisionSubject.findFirst({
      where: { id: input.divisionSubjectId, divisionId: division.id, schoolId: member.schoolId },
    });
    if (!ds) throw new ValidationError("Matière invalide pour cette classe.");
    teacherId = ds.teacherId;
  }
  const candidate = {
    id: "new",
    teacherId,
    dayOfWeek: input.dayOfWeek,
    startTime: input.startTime,
    endTime: input.endTime,
  };
  if (teacherId) {
    const existing = await prisma.timetableSlot.findMany({
      where: { schoolId: member.schoolId, teacherId, dayOfWeek: input.dayOfWeek, division: { academicYearId: division.academicYearId } },
      include: { division: { select: { name: true } } },
    });
    const conflicts = findTeacherConflicts(candidate, existing);
    if (conflicts.length > 0) {
      const c = conflicts[0];
      throw new ValidationError(
        `Conflit : l'enseignant a déjà cours en ${c.division.name} le ${dayLabel(c.dayOfWeek).toLowerCase()} de ${c.startTime} à ${c.endTime}.`
      );
    }
  }
  return prisma.timetableSlot.create({
    data: {
      schoolId: member.schoolId,
      divisionId: division.id,
      divisionSubjectId: input.divisionSubjectId ?? null,
      teacherId,
      dayOfWeek: input.dayOfWeek,
      startTime: input.startTime,
      endTime: input.endTime,
      room: input.room ?? division.room ?? null,
      label: input.label ?? null,
    },
  });
}

export async function deleteTimetableSlot(member: SchoolMember, slotId: string) {
  assertPerm(member, "TIMETABLE_EDIT");
  const res = await prisma.timetableSlot.deleteMany({ where: { id: slotId, schoolId: member.schoolId } });
  if (res.count === 0) throw new AccessError("Créneau introuvable.", 404);
}

export async function divisionTimetable(schoolId: string, divisionId: string) {
  return prisma.timetableSlot.findMany({
    where: { schoolId, divisionId },
    include: { divisionSubject: { include: { subject: true } }, teacher: { select: { name: true } } },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });
}

export async function teacherTimetable(schoolId: string, teacherId: string, academicYearId: string) {
  return prisma.timetableSlot.findMany({
    where: { schoolId, teacherId, division: { academicYearId } },
    include: { divisionSubject: { include: { subject: true } }, division: { select: { name: true } } },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });
}
