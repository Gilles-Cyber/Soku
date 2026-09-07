import { prisma } from "@/lib/prisma";

export async function getParentChildrenOverview(parentUserId: string) {
  const links = await prisma.parentChildLink.findMany({
    where: { parent: { userId: parentUserId } },
    include: { student: { include: { user: true } } },
  });

  return Promise.all(
    links.map(async (link) => {
      const studentUserId = link.student.userId;

      const enrollments = await prisma.enrollment.findMany({
        where: { userId: studentUserId },
        select: { classRoomId: true },
      });
      const classRoomIds = enrollments.map((e) => e.classRoomId);

      const recentGrades = await prisma.grade.findMany({
        where: { submission: { studentId: studentUserId } },
        include: { submission: { include: { assignment: true } } },
        orderBy: { gradedAt: "desc" },
        take: 5,
      });

      const pendingAssignments = await prisma.assignment.count({
        where: {
          classRoomId: { in: classRoomIds },
          submissions: { none: { studentId: studentUserId } },
          OR: [{ dueAt: null }, { dueAt: { gte: new Date() } }],
        },
      });

      return {
        student: link.student,
        classCount: classRoomIds.length,
        recentGrades,
        pendingAssignments,
      };
    })
  );
}
