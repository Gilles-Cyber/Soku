import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Overview = {
  student: { user: { name: string }; gradeLevel: string };
  classCount: number;
  pendingAssignments: number;
  recentGrades: {
    id: string;
    score: number;
    submission: { assignment: { title: string; pointsPossible: number } };
  }[];
};

export function ChildOverviewCard({ overview }: { overview: Overview }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{overview.student.user.name}</CardTitle>
            <p className="text-sm text-muted-foreground">{overview.student.gradeLevel}</p>
          </div>
          <div className="flex gap-2">
            <Badge variant="outline">{overview.classCount} classe(s)</Badge>
            {overview.pendingAssignments > 0 && (
              <Badge variant="warning">{overview.pendingAssignments} devoir(s) à rendre</Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {overview.recentGrades.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune note pour le moment.</p>
        ) : (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Notes récentes
            </p>
            {overview.recentGrades.map((g) => (
              <div key={g.id} className="flex items-center justify-between text-sm">
                <span className="text-foreground">{g.submission.assignment.title}</span>
                <span className="font-medium text-primary">
                  {g.score}/{g.submission.assignment.pointsPossible}
                </span>
              </div>
            ))}
          </div>
        )}
        <Link href="/tutors" className="mt-4 inline-block text-sm text-accent hover:underline">
          Trouver un répétiteur →
        </Link>
      </CardContent>
    </Card>
  );
}
