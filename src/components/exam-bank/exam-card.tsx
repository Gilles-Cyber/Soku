import { FileText, Download } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type ExamCardData = {
  id: string;
  title: string;
  subject: string;
  level: string;
  year: number | null;
  tags: string[];
  downloadCount: number;
};

export function ExamCard({ exam }: { exam: ExamCardData }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-base">{exam.title}</CardTitle>
            <CardDescription>
              {exam.subject} · {exam.level}
              {exam.year ? ` · ${exam.year}` : ""}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex items-center justify-between pt-0">
        <div className="flex flex-wrap gap-1.5">
          {exam.tags.slice(0, 3).map((t) => (
            <Badge key={t} variant="outline">
              {t}
            </Badge>
          ))}
        </div>
        <a
          href={`/api/exam-bank/${exam.id}/download`}
          className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground hover:bg-petrol-600"
        >
          <Download className="h-3.5 w-3.5" />
          Télécharger
        </a>
      </CardContent>
    </Card>
  );
}
