import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import type { Role } from "@prisma/client";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I to avoid ambiguity

export function generateJoinCode(length = 6) {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export async function generateUniqueJoinCode() {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateJoinCode();
    const existing = await prisma.classRoom.findUnique({ where: { joinCode: code } });
    if (!existing) return code;
  }
  throw new Error("Impossible de générer un code de classe unique.");
}

export type ClassAccess = {
  isTeacher: boolean;
  isEnrolled: boolean;
  isSchoolAdmin: boolean;
  canManage: boolean;
  canView: boolean;
};

/** Resolves what the given user is allowed to do with a class, without loading the class itself. */
export async function getClassAccess(
  classId: string,
  user: { id: string; role: Role; schoolId: string | null }
): Promise<ClassAccess | null> {
  const classRoom = await prisma.classRoom.findUnique({
    where: { id: classId },
    select: {
      schoolId: true,
      teacher: { select: { userId: true } },
    },
  });
  if (!classRoom) return null;

  const isTeacher = classRoom.teacher.userId === user.id;
  const isSchoolAdmin = user.role === "SCHOOL_ADMIN" && user.schoolId === classRoom.schoolId;

  const isEnrolled =
    user.role === "STUDENT"
      ? Boolean(
          await prisma.enrollment.findUnique({
            where: { userId_classRoomId: { userId: user.id, classRoomId: classId } },
          })
        )
      : false;

  return {
    isTeacher,
    isEnrolled,
    isSchoolAdmin,
    canManage: isTeacher || isSchoolAdmin,
    canView: isTeacher || isSchoolAdmin || isEnrolled,
  };
}

/** For use at the top of a class-scoped page/layout: enforces auth + membership, or redirects/404s. */
export async function requireClassAccess(classId: string) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const access = await getClassAccess(classId, session.user);
  if (!access) notFound();
  if (!access.canView) redirect("/classes");

  return { session, access };
}
