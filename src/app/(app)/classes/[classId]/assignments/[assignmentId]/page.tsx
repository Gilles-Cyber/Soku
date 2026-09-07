import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireClassAccess } from "@/lib/classroom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "@/components/motion/reveal";
import { SubmissionForm } from "@/components/classroom/submission-form";
import { GradeRow } from "@/components/classroom/grade-row";

function formatDue(date: Date | null) {
  if (!date) return "Pas d'échéance";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default async function AssignmentDetailPage({
  params,
}: {
  params: Promise<{ classId: string; assignmentId: string }>;
}) {
  const { classId, assignmentId } = await params;
  const { session, access } = await requireClassAccess(classId);

  const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId } });
  if (!assignment || assignment.classRoomId !== classId) notFound();

  return (
    <div className="space-y-6">
      <Reveal>
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-xl">{assignment.title}</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  Échéance : {formatDue(assignment.dueAt)}
                </p>
              </div>
              <Badge variant="outline">{assignment.pointsPossible} pts</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm text-foreground">{assignment.instructions}</p>
          </CardContent>
        </Card>
      </Reveal>

      {access.isEnrolled && (
        <Reveal delay={0.1}>
          <StudentSubmissionSection assignmentId={assignmentId} studentId={session.user.id} />
        </Reveal>
      )}

      {access.canManage && (
        <Reveal delay={0.1}>
          <TeacherGradingSection assignmentId={assignmentId} pointsPossible={assignment.pointsPossible} />
        </Reveal>
      )}
    </div>
  );
}

async function StudentSubmissionSection({
  assignmentId,
  studentId,
}: {
  assignmentId: string;
  studentId: string;
}) {
  const submission = await prisma.submission.findUnique({
    where: { assignmentId_studentId: { assignmentId, studentId } },
    include: { grade: true },
  });

  return (
    <div className="space-y-4">
      <SubmissionForm
        assignmentId={assignmentId}
        initialText={submission?.textContent ?? ""}
        submitted={Boolean(submission?.submittedAt)}
      />
      {submission?.grade && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Votre note</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-primary">{submission.grade.score} pts</p>
            {submission.grade.feedback && (
              <p className="mt-2 text-sm text-muted-foreground">{submission.grade.feedback}</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

async function TeacherGradingSection({
  assignmentId,
  pointsPossible,
}: {
  assignmentId: string;
  pointsPossible: number;
}) {
  const submissions = await prisma.submission.findMany({
    where: { assignmentId, submittedAt: { not: null } },
    include: { grade: true },
    orderBy: { submittedAt: "asc" },
  });

  const studentIds = submissions.map((s) => s.studentId);
  const students = await prisma.user.findMany({
    where: { id: { in: studentIds } },
    select: { id: true, name: true },
  });
  const studentName = new Map(students.map((s) => [s.id, s.name]));

  if (submissions.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Aucun élève n&apos;a encore rendu ce devoir.
        </CardContent>
      </Card>
    );
  }

  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        Rendus ({submissions.length})
      </h2>
      <div className="space-y-3">
        {submissions.map((s) => (
          <GradeRow
            key={s.id}
            submissionId={s.id}
            studentName={studentName.get(s.studentId) ?? "Élève"}
            textContent={s.textContent ?? ""}
            late={s.late}
            pointsPossible={pointsPossible}
            existingScore={s.grade?.score ?? null}
            existingFeedback={s.grade?.feedback ?? null}
          />
        ))}
      </div>
    </div>
  );
}
