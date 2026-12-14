import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { seedGestion, seedOtherSchool } from "./seed-gestion";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "password123";

async function upsertUser(data: {
  email: string;
  name: string;
  role: "SCHOOL_ADMIN" | "TEACHER" | "STUDENT" | "PARENT" | "TUTOR" | "ACCOUNTANT" | "SECRETARY";
  schoolId?: string;
}) {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  return prisma.user.upsert({
    where: { email: data.email },
    update: {},
    create: { ...data, passwordHash },
  });
}

async function main() {
  console.log("Seeding SOKU demo data...");

  const school = await prisma.school.upsert({
    where: { id: "demo-school" },
    update: {},
    create: {
      id: "demo-school",
      name: "Lycée Démo SOKU",
      address: "BP 1234, quartier Bastos, Yaoundé",
    },
  });

  await upsertUser({
    email: "admin@soku.demo",
    name: "Awa Ndiaye",
    role: "SCHOOL_ADMIN",
    schoolId: school.id,
  });

  const otherSchool = await prisma.school.upsert({
    where: { id: "demo-school-2" },
    update: {},
    create: {
      id: "demo-school-2",
      name: "Collège Excellence",
      address: "Avenue Kennedy, Douala",
    },
  });

  const teacher = await upsertUser({
    email: "prof.math@soku.demo",
    name: "Moussa Fall",
    role: "TEACHER",
    schoolId: school.id,
  });
  await prisma.teacherProfile.upsert({
    where: { userId: teacher.id },
    update: {},
    create: { userId: teacher.id, subjects: ["Mathématiques"] },
  });

  const studentEmails = [
    { email: "eleve1@soku.demo", name: "Fatou Sow", schoolId: school.id },
    { email: "eleve2@soku.demo", name: "Ibrahima Ba", schoolId: school.id },
    { email: "eleve3@soku.demo", name: "Sokhna Diagne", schoolId: otherSchool.id },
  ];
  const students = [];
  for (const s of studentEmails) {
    const user = await upsertUser({ ...s, role: "STUDENT" });
    await prisma.studentProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, gradeLevel: "Terminale S", xp: 120, level: 2, streakDays: 3 },
    });
    students.push(user);
  }

  const parent = await upsertUser({
    email: "parent@soku.demo",
    name: "Cheikh Diop",
    role: "PARENT",
  });
  const parentProfile = await prisma.parentProfile.upsert({
    where: { userId: parent.id },
    update: {},
    create: { userId: parent.id },
  });
  const firstStudentProfile = await prisma.studentProfile.findUnique({
    where: { userId: students[0].id },
  });
  if (firstStudentProfile) {
    await prisma.parentChildLink.upsert({
      where: {
        parentId_studentId: {
          parentId: parentProfile.id,
          studentId: firstStudentProfile.id,
        },
      },
      update: {},
      create: { parentId: parentProfile.id, studentId: firstStudentProfile.id },
    });
  }

  const tutor = await upsertUser({
    email: "tuteur@soku.demo",
    name: "Bineta Sarr",
    role: "TUTOR",
  });
  await prisma.tutorProfile.upsert({
    where: { userId: tutor.id },
    update: {},
    create: {
      userId: tutor.id,
      bio: "Professeure de mathématiques et physique, 8 ans d'expérience.",
      subjects: ["Mathématiques", "Physique"],
      levels: ["Collège", "Lycée"],
      hourlyRate: 15,
      city: "Dakar",
      avgRating: 4.8,
      reviewCount: 12,
    },
  });

  const teacherUser = await prisma.user.findUnique({ where: { email: "prof.math@soku.demo" } });
  if (teacherUser) {
    await prisma.examArchive.upsert({
      where: { id: "demo-exam-1" },
      update: {},
      create: {
        id: "demo-exam-1",
        title: "Bac Blanc Mathématiques",
        subject: "Mathématiques",
        level: "Terminale S",
        year: 2025,
        tags: ["bac blanc", "dérivées", "probabilités"],
        fileUrl: "/uploads/exams/demo-placeholder.pdf",
        uploadedById: teacherUser.id,
        schoolId: school.id,
      },
    });
    await prisma.examArchive.upsert({
      where: { id: "demo-exam-2" },
      update: {},
      create: {
        id: "demo-exam-2",
        title: "Contrôle Continu - Fonctions",
        subject: "Mathématiques",
        level: "Première",
        year: 2024,
        tags: ["fonctions", "contrôle continu"],
        fileUrl: "/uploads/exams/demo-placeholder.pdf",
        uploadedById: teacherUser.id,
        schoolId: school.id,
      },
    });
  }

  const discoveryTopics = [
    { id: "demo-discovery-maths", topic: "Aide en Mathématiques" },
    { id: "demo-discovery-bac2026", topic: "Révisions Bac 2026" },
    { id: "demo-discovery-sciences", topic: "Entraide Sciences" },
  ];
  const discoveryRooms = [];
  for (const { id, topic } of discoveryTopics) {
    const room = await prisma.chatRoom.upsert({
      where: { id },
      update: {},
      create: { id, type: "DISCOVERY", topic },
    });
    discoveryRooms.push(room);
  }

  if (discoveryRooms[0] && students[0] && students[2]) {
    const existing = await prisma.chatMessage.findFirst({
      where: { chatRoomId: discoveryRooms[0].id },
    });
    if (!existing) {
      await prisma.chatMessage.create({
        data: {
          chatRoomId: discoveryRooms[0].id,
          senderId: students[0].id,
          body: "Salut ! Quelqu'un a compris l'exercice 4 sur les suites ?",
        },
      });
      await prisma.chatMessage.create({
        data: {
          chatRoomId: discoveryRooms[0].id,
          senderId: students[2].id,
          body: "Oui, il faut montrer que la suite est décroissante et minorée. Je peux t'expliquer !",
        },
      });
    }
  }

  const achievements = [
    {
      code: "FIRST_SUBMISSION",
      title: "Premier pas",
      description: "Rendre son premier devoir",
      iconKey: "clipboard-check",
      xpReward: 20,
    },
    {
      code: "STREAK_3",
      title: "Sur ma lancée",
      description: "3 jours d'activité consécutifs",
      iconKey: "flame",
      xpReward: 30,
    },
    {
      code: "STREAK_7",
      title: "Semaine studieuse",
      description: "7 jours d'activité consécutifs",
      iconKey: "flame",
      xpReward: 70,
    },
    {
      code: "FIRST_AI_CHAT",
      title: "Curieux·se",
      description: "Poser sa première question à l'IA tutrice",
      iconKey: "sparkles",
      xpReward: 15,
    },
    {
      code: "TOP_GRADE",
      title: "Sans faute",
      description: "Obtenir la note maximale à un devoir",
      iconKey: "trophy",
      xpReward: 50,
    },
  ];
  for (const a of achievements) {
    await prisma.achievement.upsert({ where: { code: a.code }, update: {}, create: a });
  }

  if (students[0]) {
    const firstSubmissionAchievement = await prisma.achievement.findUnique({
      where: { code: "FIRST_SUBMISSION" },
    });
    if (firstSubmissionAchievement) {
      await prisma.userAchievement.upsert({
        where: {
          userId_achievementId: {
            userId: students[0].id,
            achievementId: firstSubmissionAchievement.id,
          },
        },
        update: {},
        create: { userId: students[0].id, achievementId: firstSubmissionAchievement.id },
      });
    }
  }

  await seedGestion(prisma, { schoolId: school.id, password: DEMO_PASSWORD });
  await seedOtherSchool(prisma, { schoolId: otherSchool.id, password: DEMO_PASSWORD });

  console.log("Seed terminé. Comptes de démo (mot de passe: password123):");
  console.log("- admin@soku.demo (Admin d'école)");
  console.log("- prof.math@soku.demo (Enseignant)");
  console.log("- eleve1@soku.demo / eleve2@soku.demo / eleve3@soku.demo (Élèves, école 2 pour eleve3)");
  console.log("- parent@soku.demo (Parent)");
  console.log("- tuteur@soku.demo (Répétiteur)");
  console.log("- econome@soku.demo (Économe) / secretariat@soku.demo (Secrétariat)");
  console.log("- prof.francais@soku.demo, prof.anglais@soku.demo… (Enseignants)");
  console.log("- admin2@soku.demo (Admin de la 2e école, pour vérifier le cloisonnement)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
