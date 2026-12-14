/**
 * Jeu de données de démonstration « gestion d'établissement » (Cameroun) pour l'école de démo.
 * Idempotent : si l'année 2026-2027 existe déjà pour l'école, rien n'est recréé.
 * Les numéros de téléphone sont FICTIFS (plage 699 00 xx xx) — ne pas les utiliser.
 */
import type { PrismaClient, Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { findTeacherConflicts } from "../src/lib/school/timetable";
import { formatMatricule } from "../src/lib/school/matricule";
import { formatReceiptNumber } from "../src/lib/school/fees";

const token = () => randomBytes(32).toString("base64url");
const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/** PRNG déterministe (mulberry32) pour un jeu de données reproductible. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LAST_NAMES = [
  "MBALLA", "NKOULOU", "FOTSO", "KAMGA", "TCHOUMI", "ABENA", "MBARGA", "ESSOMBA", "OWONA", "ATANGANA",
  "NDONGO", "FOUDA", "MANGA", "EKOTTO", "NANA", "TAGNE", "DJOUMESSI", "WAMBA", "KENFACK", "NGUEMO",
  "SIMO", "TALLA", "NGONO", "EBOGO", "MVONDO", "ONANA", "BELLA", "ZAMBO", "MOUKOKO", "EWANE",
  "NJOYA", "NGASSA", "TCHINDA", "FEUDJIO", "YOMBA", "AWONO", "NGO BASSA", "EYENGA", "MEKA", "BIKOE",
];
const BOYS = [
  "Junior", "Brice", "Arnaud", "Cédric", "Franck", "Yannick", "Loïc", "Ulrich", "Steve", "Hervé",
  "Boris", "Christian", "Landry", "Rodrigue", "Patrick", "Serge", "Thierry", "Willy", "Ange", "Dylan",
];
const GIRLS = [
  "Brenda", "Laure", "Carine", "Sandrine", "Murielle", "Nadège", "Vanessa", "Larissa", "Josiane", "Christelle",
  "Danielle", "Ornella", "Michèle", "Rachel", "Grâce", "Prisca", "Estelle", "Flore", "Aïcha", "Manuella",
];
const PLACES = ["Yaoundé", "Douala", "Bafoussam", "Garoua", "Bamenda", "Ebolowa", "Bertoua", "Ngaoundéré", "Kribi", "Dschang", "Edéa", "Mbalmayo"];
const RELATIONS = ["Père", "Mère", "Tuteur", "Tante", "Oncle"];

const SUBJECTS = [
  { code: "FRA", name: "Français", group: "1. Matières littéraires", order: 1 },
  { code: "ANG", name: "Anglais", group: "1. Matières littéraires", order: 2 },
  { code: "PHILO", name: "Philosophie", group: "1. Matières littéraires", order: 3 },
  { code: "HG", name: "Histoire-Géographie", group: "1. Matières littéraires", order: 4 },
  { code: "ECM", name: "Éducation à la citoyenneté", group: "1. Matières littéraires", order: 5 },
  { code: "MATH", name: "Mathématiques", group: "2. Matières scientifiques", order: 6 },
  { code: "PC", name: "Physique-Chimie", group: "2. Matières scientifiques", order: 7 },
  { code: "SVT", name: "Sciences de la vie et de la Terre", group: "2. Matières scientifiques", order: 8 },
  { code: "INFO", name: "Informatique", group: "2. Matières scientifiques", order: 9 },
  { code: "EPS", name: "Éducation physique et sportive", group: "3. Autres matières", order: 10 },
];

const TEACHERS = [
  { email: "prof.francais@soku.demo", name: "Esther Ngo Bassa", subjects: ["FRA"] },
  { email: "prof.anglais@soku.demo", name: "Paul Tchoumi", subjects: ["ANG"] },
  { email: "prof.histoire@soku.demo", name: "Jean Kamga", subjects: ["HG", "ECM"] },
  { email: "prof.physique@soku.demo", name: "Joseph Abena", subjects: ["PC", "INFO"] },
  { email: "prof.svt@soku.demo", name: "Marie Fouda", subjects: ["SVT"] },
  { email: "prof.philo@soku.demo", name: "Didier Nkoulou", subjects: ["PHILO"] },
  { email: "prof.eps@soku.demo", name: "Alain Mbarga", subjects: ["EPS"] },
];

const DIVISIONS = [
  { name: "6e A", level: "6e", series: null, room: "Salle 3", coefs: { FRA: 4, ANG: 3, MATH: 4, HG: 2, ECM: 1, SVT: 2, INFO: 1, EPS: 1 } },
  { name: "4e B", level: "4e", series: null, room: "Salle 8", coefs: { FRA: 4, ANG: 3, MATH: 4, PC: 2, SVT: 2, HG: 2, ECM: 1, INFO: 1, EPS: 1 } },
  { name: "2nde C", level: "2nde", series: "C", room: "Salle 12", coefs: { FRA: 3, ANG: 2, MATH: 5, PC: 4, SVT: 2, HG: 2, ECM: 1, INFO: 2, EPS: 1 } },
  { name: "Tle D", level: "Tle", series: "D", room: "Salle 15", coefs: { FRA: 2, ANG: 2, PHILO: 2, MATH: 4, PC: 4, SVT: 5, HG: 2, INFO: 1, EPS: 1 } },
] as const;

const LEVELS = [
  { name: "6e", order: 1, cycle: "Premier cycle" },
  { name: "5e", order: 2, cycle: "Premier cycle" },
  { name: "4e", order: 3, cycle: "Premier cycle" },
  { name: "3e", order: 4, cycle: "Premier cycle" },
  { name: "2nde", order: 5, cycle: "Second cycle" },
  { name: "1ère", order: 6, cycle: "Second cycle" },
  { name: "Tle", order: 7, cycle: "Second cycle" },
];

const SEQUENCES = [
  { n: 1, t: 1, start: "2026-09-07", end: "2026-10-16" },
  { n: 2, t: 1, start: "2026-10-19", end: "2026-12-11" },
  { n: 3, t: 2, start: "2027-01-04", end: "2027-02-12" },
  { n: 4, t: 2, start: "2027-02-15", end: "2027-03-26" },
  { n: 5, t: 3, start: "2027-04-06", end: "2027-05-07" },
  { n: 6, t: 3, start: "2027-05-10", end: "2027-06-11" },
];

/** Grille horaire : 6 créneaux par jour du lundi au vendredi. */
const TIMES = [
  ["07:30", "08:25"],
  ["08:25", "09:20"],
  ["09:20", "10:15"],
  ["10:30", "11:25"],
  ["11:25", "12:20"],
  ["13:00", "13:55"],
];

export async function seedGestion(prisma: PrismaClient, opts: { schoolId: string; password: string }) {
  const { schoolId } = opts;
  const existingYear = await prisma.academicYear.findUnique({
    where: { schoolId_name: { schoolId, name: "2026-2027" } },
  });
  if (existingYear) {
    console.log("Gestion d'établissement : jeu de démo déjà présent, ignoré.");
    return;
  }
  const random = rng(20262027);
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(random() * arr.length)];
  const passwordHash = await bcrypt.hash(opts.password, 10);

  await prisma.school.update({
    where: { id: schoolId },
    data: {
      address: "BP 1234, quartier Bastos, Yaoundé",
      city: "Yaoundé",
      phone: "+237699000001",
      email: "contact@lycee-demo.soku.demo",
      headerRight: "Ministère des Enseignements Secondaires\nDélégation régionale du Centre",
      matriculePrefix: "LDS",
      plan: "ETABLISSEMENT",
      planExpiresAt: d("2027-01-13"),
    },
  });

  // ---- Personnel ----
  const upsertStaff = async (email: string, name: string, role: "ACCOUNTANT" | "SECRETARY" | "TEACHER") =>
    prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, name, role, schoolId, passwordHash },
    });
  await upsertStaff("econome@soku.demo", "Rose Essomba", "ACCOUNTANT");
  await upsertStaff("secretariat@soku.demo", "Clarisse Owona", "SECRETARY");
  const admin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@soku.demo" } });

  const teacherBySubject = new Map<string, string>();
  const mathTeacher = await prisma.user.findUniqueOrThrow({ where: { email: "prof.math@soku.demo" } });
  teacherBySubject.set("MATH", mathTeacher.id);
  for (const t of TEACHERS) {
    const u = await upsertStaff(t.email, t.name, "TEACHER");
    await prisma.teacherProfile.upsert({
      where: { userId: u.id },
      update: {},
      create: { userId: u.id, subjects: t.subjects.map((c) => SUBJECTS.find((s) => s.code === c)!.name) },
    });
    for (const c of t.subjects) teacherBySubject.set(c, u.id);
  }

  // ---- Année, trimestres, séquences ----
  const year = await prisma.academicYear.create({
    data: { schoolId, name: "2026-2027", startDate: d("2026-09-07"), endDate: d("2027-06-30"), isActive: true },
  });
  const seqIds = new Map<number, string>();
  for (const t of [1, 2, 3]) {
    const term = await prisma.term.create({ data: { schoolId, academicYearId: year.id, number: t, name: `Trimestre ${t}` } });
    for (const s of SEQUENCES.filter((x) => x.t === t)) {
      const seq = await prisma.sequence.create({
        data: {
          schoolId,
          academicYearId: year.id,
          termId: term.id,
          number: s.n,
          name: `Séquence ${s.n}`,
          startDate: d(s.start),
          endDate: d(s.end),
          locked: s.n === 1,
        },
      });
      seqIds.set(s.n, seq.id);
    }
  }

  // ---- Niveaux & matières ----
  for (const l of LEVELS) {
    await prisma.level.upsert({
      where: { schoolId_name: { schoolId, name: l.name } },
      update: {},
      create: { ...l, schoolId },
    });
  }
  const levels = await prisma.level.findMany({ where: { schoolId } });
  const subjectIds = new Map<string, string>();
  for (const s of SUBJECTS) {
    const sub = await prisma.subject.upsert({
      where: { schoolId_code: { schoolId, code: s.code } },
      update: {},
      create: { ...s, schoolId },
    });
    subjectIds.set(s.code, sub.id);
  }

  // ---- Frais scolaires par niveau ----
  const feePlan = (second: boolean) => [
    { type: "INSCRIPTION", label: "Inscription", amount: 10000, due: "2026-09-07" },
    { type: "APEE", label: "APEE", amount: 15000, due: "2026-09-30" },
    { type: "TENUE", label: "Tenue scolaire", amount: 12000, due: "2026-09-30" },
    { type: "TRANCHE_1", label: "Tranche 1", amount: second ? 45000 : 40000, due: "2026-10-15" },
    { type: "TRANCHE_2", label: "Tranche 2", amount: second ? 40000 : 35000, due: "2026-12-01" },
    { type: "TRANCHE_3", label: "Tranche 3", amount: second ? 35000 : 30000, due: "2027-02-15" },
  ] as const;
  for (const l of levels) {
    const second = l.order >= 5;
    await prisma.feeItem.createMany({
      data: feePlan(second).map((f, i) => ({
        schoolId,
        academicYearId: year.id,
        levelId: l.id,
        type: f.type,
        label: f.label,
        amount: f.amount,
        dueDate: d(f.due),
        order: i,
      })),
    });
  }

  // ---- Classes, matières/coef, élèves ----
  let matriculeSeq = 0;
  let receiptSeq = 0;
  const eleve1 = await prisma.user.findUnique({ where: { email: "eleve1@soku.demo" } });
  const parentUser = await prisma.user.findUnique({ where: { email: "parent@soku.demo" } });
  const allSlots: { id: string; teacherId: string | null; dayOfWeek: number; startTime: string; endTime: string }[] = [];

  for (const [di, def] of DIVISIONS.entries()) {
    const level = levels.find((l) => l.name === def.level)!;
    const headCode = (["FRA", "MATH", "PC", "SVT"] as const)[di];
    const division = await prisma.division.create({
      data: {
        schoolId,
        academicYearId: year.id,
        levelId: level.id,
        name: def.name,
        series: def.series,
        capacity: 60,
        room: def.room,
        headTeacherId: teacherBySubject.get(headCode) ?? null,
      },
    });
    const dsList: { id: string; code: string; subjectId: string; coef: number; teacherId: string | null }[] = [];
    for (const [code, coef] of Object.entries(def.coefs)) {
      const ds = await prisma.divisionSubject.create({
        data: {
          schoolId,
          divisionId: division.id,
          subjectId: subjectIds.get(code)!,
          coefficient: coef,
          teacherId: teacherBySubject.get(code) ?? null,
        },
      });
      dsList.push({ id: ds.id, code, subjectId: ds.subjectId, coef, teacherId: ds.teacherId });
    }

    // Emploi du temps : remplissage glouton sans conflit d'enseignant.
    const quota = new Map(dsList.map((x) => [x.id, Math.max(1, Math.min(x.coef, 5))]));
    for (let day = 1; day <= 5; day++) {
      for (const [ti, [start, end]] of TIMES.entries()) {
        if (ti === 5 && day >= 3) continue;
        const candidates = [...dsList]
          .filter((x) => (quota.get(x.id) ?? 0) > 0)
          .sort((a, b) => (quota.get(b.id) ?? 0) - (quota.get(a.id) ?? 0) || ((a.code.charCodeAt(0) + day + ti + di) % 3) - 1);
        for (const c of candidates) {
          const slot = { id: "x", teacherId: c.teacherId, dayOfWeek: day, startTime: start, endTime: end };
          if (findTeacherConflicts(slot, allSlots).length > 0) continue;
          const created = await prisma.timetableSlot.create({
            data: {
              schoolId,
              divisionId: division.id,
              divisionSubjectId: c.id,
              teacherId: c.teacherId,
              dayOfWeek: day,
              startTime: start,
              endTime: end,
              room: c.code === "EPS" ? "Terrain" : def.room,
            },
          });
          allSlots.push({ ...slot, id: created.id });
          quota.set(c.id, (quota.get(c.id) ?? 0) - 1);
          break;
        }
      }
    }

    const students: { id: string; ability: number }[] = [];
    const count = 25;
    for (let i = 0; i < count; i++) {
      const isFirstTle = di === 3 && i === 0 && eleve1;
      const sex = isFirstTle ? "F" : random() < 0.5 ? "M" : "F";
      const lastName = isFirstTle ? "SOW" : pick(LAST_NAMES);
      const firstNames = isFirstTle ? "Fatou" : sex === "M" ? `${pick(BOYS)} ${pick(BOYS)}` : `${pick(GIRLS)} ${pick(GIRLS)}`;
      const baseAge = 11 + DIVISIONS.findIndex((x) => x.name === def.name) * 2 + (def.level === "Tle" ? 1 : 0);
      const birthYear = 2026 - baseAge - (random() < 0.2 ? 1 : 0);
      const birth = new Date(Date.UTC(birthYear, Math.floor(random() * 12), 1 + Math.floor(random() * 28)));
      matriculeSeq++;
      const parentLast = lastName;
      const phone = `+23769900${String(1000 + di * 100 + i).slice(-4)}`;
      const student = await prisma.student.create({
        data: {
          schoolId,
          matricule: formatMatricule("LDS", 2026, matriculeSeq),
          lastName,
          firstNames,
          sex,
          birthDate: birth,
          birthPlace: pick(PLACES),
          nationality: "Camerounaise",
          parentToken: token(),
          cardToken: token(),
          userId: isFirstTle ? eleve1!.id : null,
          guardians: {
            create: isFirstTle && parentUser
              ? { schoolId, name: "Cheikh DIOP", relation: "Père", phone: "+237699000099", whatsapp: "+237699000099", isPrimary: true, userId: parentUser.id }
              : {
                  schoolId,
                  name: `${random() < 0.5 ? "M." : "Mme"} ${parentLast}`,
                  relation: pick(RELATIONS),
                  phone,
                  whatsapp: phone,
                  isPrimary: true,
                },
          },
        },
      });
      await prisma.divisionEnrollment.create({
        data: {
          schoolId,
          studentId: student.id,
          academicYearId: year.id,
          divisionId: division.id,
          repeating: random() < 0.12,
        },
      });
      students.push({ id: student.id, ability: 7 + random() * 9 });
    }

    // ---- Notes séquences 1 à 3 ----
    const marks: Prisma.MarkCreateManyInput[] = [];
    for (const s of students) {
      for (const ds of dsList) {
        for (const n of [1, 2, 3]) {
          const r = random();
          const base = {
            schoolId,
            studentId: s.id,
            sequenceId: seqIds.get(n)!,
            subjectId: ds.subjectId,
            divisionSubjectId: ds.id,
            enteredById: ds.teacherId ?? admin.id,
          };
          if (r < 0.02) marks.push({ ...base, kind: "ABS", value: null });
          else {
            const v = Math.min(20, Math.max(0, s.ability + (random() - 0.5) * 7));
            marks.push({ ...base, kind: "NOTE", value: Math.round(v * 4) / 4 });
          }
        }
      }
    }
    await prisma.mark.createMany({ data: marks });

    // ---- Présences : quelques appels avec absences ----
    const callDates = ["2026-10-05", "2026-10-20", "2026-11-09", "2026-11-23", "2026-12-07"];
    for (const date of callDates) {
      for (const session of ["Matin", "Après-midi"]) {
        const call = await prisma.attendanceCall.create({
          data: { schoolId, divisionId: division.id, date: d(date), session, takenById: admin.id },
        });
        const absents = students.filter(() => random() < 0.06);
        for (const a of absents) {
          const status = random() < 0.25 ? "RETARD" : random() < 0.2 ? "EXCUSE" : "ABSENT";
          const justified = status === "EXCUSE" || (status === "ABSENT" && random() < 0.4);
          await prisma.attendanceRecord.create({
            data: {
              schoolId,
              callId: call.id,
              studentId: a.id,
              divisionId: division.id,
              date: d(date),
              session,
              status,
              hours: status === "RETARD" ? 1 : session === "Matin" ? 4 : 2,
              justified,
              justification: justified && status === "ABSENT" ? "Certificat médical" : null,
              justifiedAt: justified ? d(date) : null,
              recordedById: admin.id,
            },
          });
        }
      }
    }

    // ---- Paiements partiels ----
    const levelItems = await prisma.feeItem.findMany({ where: { academicYearId: year.id, levelId: level.id } });
    const total = levelItems.reduce((sum, f) => sum + f.amount, 0);
    for (const [i, s] of students.entries()) {
      if (i % 9 === 4) {
        await prisma.studentDiscount.create({
          data: {
            schoolId,
            studentId: s.id,
            academicYearId: year.id,
            kind: "PERCENT",
            value: 50,
            feeItemType: null,
            reason: "Bourse d'excellence",
            createdById: admin.id,
          },
        });
      }
      const share = random();
      const net = i % 9 === 4 ? Math.round(total / 2) : total;
      const toPay = share < 0.15 ? 0 : share > 0.8 ? net : Math.round((net * share) / 5000) * 5000;
      let left = toPay;
      const dates = ["2026-09-08", "2026-10-12", "2026-11-28", "2026-12-14"];
      const methods = ["ESPECES", "MTN_MOMO", "ORANGE_MONEY", "ESPECES"] as const;
      for (const [k, date] of dates.entries()) {
        if (left <= 0) break;
        const amount = k === dates.length - 1 ? left : Math.min(left, Math.round((total / 3) / 5000) * 5000);
        if (amount <= 0) continue;
        receiptSeq++;
        await prisma.feePayment.create({
          data: {
            schoolId,
            studentId: s.id,
            academicYearId: year.id,
            amount,
            paidAt: d(date),
            method: methods[k],
            reference: methods[k] === "ESPECES" ? null : `MP${date.replace(/-/g, "")}.${1000 + receiptSeq}`,
            receiptNumber: formatReceiptNumber(2026, receiptSeq),
            receivedById: admin.id,
            receivedByName: "Rose Essomba",
          },
        });
        left -= amount;
      }
    }

    // ---- Discipline ----
    const [s1, s2] = [students[3], students[11]];
    await prisma.disciplineRecord.createMany({
      data: [
        { schoolId, studentId: s1.id, academicYearId: year.id, type: "AVERTISSEMENT", reason: "Bavardages répétés en classe", date: d("2026-10-14"), decidedBy: "Surveillant général", recordedById: admin.id },
        { schoolId, studentId: s2.id, academicYearId: year.id, type: "CONSIGNE", reason: "Devoir non rendu", date: d("2026-11-18"), hours: 2, decidedBy: "Professeur principal", recordedById: admin.id },
        ...(di === 1
          ? [{ schoolId, studentId: students[7].id, academicYearId: year.id, type: "EXCLUSION_TEMPORAIRE" as const, reason: "Bagarre dans la cour", date: d("2026-11-25"), startDate: d("2026-11-26"), endDate: d("2026-11-28"), decidedBy: "Conseil de discipline", recordedById: admin.id }]
          : []),
      ],
    });

    if (di === 1) {
      await prisma.schoolAnnouncement.create({
        data: {
          schoolId,
          divisionId: division.id,
          title: "Sortie pédagogique au Musée national",
          body: "Les élèves de 4e B visiteront le Musée national de Yaoundé le vendredi 22 janvier 2027. Participation : 2 000 FCFA, à remettre au professeur principal.",
          authorId: admin.id,
          authorName: admin.name,
        },
      });
    }
  }

  await prisma.school.update({
    where: { id: schoolId },
    data: { matriculeCounter: matriculeSeq, receiptCounter: receiptSeq },
  });
  await prisma.schoolAnnouncement.create({
    data: {
      schoolId,
      title: "Réunion des parents d'élèves",
      body: "Une réunion générale des parents se tiendra le samedi 9 janvier 2027 à 9 h dans la grande salle. Ordre du jour : résultats du premier trimestre et vie de l'établissement.",
      authorId: admin.id,
      authorName: admin.name,
    },
  });

  console.log(`Gestion d'établissement : ${matriculeSeq} élèves, 4 classes, notes S1–S3, paiements, emploi du temps.`);
}

/** Petite école B (cloisonnement) : une année, une classe, deux élèves, un admin. */
export async function seedOtherSchool(prisma: PrismaClient, opts: { schoolId: string; password: string }) {
  const { schoolId } = opts;
  const exists = await prisma.academicYear.findFirst({ where: { schoolId } });
  if (exists) return;
  const passwordHash = await bcrypt.hash(opts.password, 10);
  await prisma.user.upsert({
    where: { email: "admin2@soku.demo" },
    update: {},
    create: { email: "admin2@soku.demo", name: "Admin Collège Excellence", role: "SCHOOL_ADMIN", schoolId, passwordHash },
  });
  const year = await prisma.academicYear.create({
    data: { schoolId, name: "2026-2027", startDate: d("2026-09-07"), endDate: d("2027-06-30"), isActive: true },
  });
  const level = await prisma.level.create({ data: { schoolId, name: "6e", order: 1, cycle: "Premier cycle" } });
  const division = await prisma.division.create({ data: { schoolId, academicYearId: year.id, levelId: level.id, name: "6e Excellence" } });
  for (const [i, name] of [["ETOUNDI", "Paul"], ["NDZANA", "Lucie"]].entries()) {
    const s = await prisma.student.create({
      data: {
        schoolId,
        matricule: formatMatricule("CE", 2026, i + 1),
        lastName: name[0],
        firstNames: name[1],
        sex: i === 0 ? "M" : "F",
        parentToken: token(),
        cardToken: token(),
      },
    });
    await prisma.divisionEnrollment.create({
      data: { schoolId, studentId: s.id, academicYearId: year.id, divisionId: division.id },
    });
  }
  await prisma.school.update({ where: { id: schoolId }, data: { matriculePrefix: "CE", matriculeCounter: 2 } });
}
