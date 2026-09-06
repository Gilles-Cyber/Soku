import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "password123";

async function upsertUser(data: {
  email: string;
  name: string;
  role: "SCHOOL_ADMIN" | "TEACHER" | "STUDENT" | "PARENT" | "TUTOR";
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
      address: "12 rue de l'École, Dakar",
    },
  });

  const admin = await upsertUser({
    email: "admin@soku.demo",
    name: "Awa Ndiaye",
    role: "SCHOOL_ADMIN",
    schoolId: school.id,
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
    { email: "eleve1@soku.demo", name: "Fatou Sow" },
    { email: "eleve2@soku.demo", name: "Ibrahima Ba" },
  ];
  const students = [];
  for (const s of studentEmails) {
    const user = await upsertUser({ ...s, role: "STUDENT", schoolId: school.id });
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

  console.log("Seed terminé. Comptes de démo (mot de passe: password123):");
  console.log("- admin@soku.demo (Admin d'école)");
  console.log("- prof.math@soku.demo (Enseignant)");
  console.log("- eleve1@soku.demo / eleve2@soku.demo (Élèves)");
  console.log("- parent@soku.demo (Parent)");
  console.log("- tuteur@soku.demo (Répétiteur)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
