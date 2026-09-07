import Link from "next/link";
import { Star, MapPin, Video } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type TutorCardData = {
  id: string;
  bio: string;
  subjects: string[];
  levels: string[];
  hourlyRate: number;
  city: string | null;
  remote: boolean;
  avgRating: number;
  reviewCount: number;
  user: { name: string };
};

export function TutorCard({ tutor }: { tutor: TutorCardData }) {
  return (
    <Link href={`/tutors/${tutor.id}`}>
      <Card className="h-full transition-shadow hover:shadow-md">
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <div>
              <CardTitle>{tutor.user.name}</CardTitle>
              <CardDescription className="line-clamp-2">{tutor.bio}</CardDescription>
            </div>
            <Badge variant="accent" className="shrink-0">
              {tutor.hourlyRate} €/h
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          <div className="flex flex-wrap gap-1.5">
            {tutor.subjects.slice(0, 3).map((s) => (
              <Badge key={s} variant="secondary">
                {s}
              </Badge>
            ))}
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            {tutor.reviewCount > 0 ? (
              <span className="flex items-center gap-1">
                <Star className="h-3.5 w-3.5 fill-gold-400 text-gold-400" />
                {tutor.avgRating.toFixed(1)} ({tutor.reviewCount})
              </span>
            ) : (
              <span>Pas encore d&apos;avis</span>
            )}
            {tutor.city && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {tutor.city}
              </span>
            )}
            {tutor.remote && (
              <span className="flex items-center gap-1">
                <Video className="h-3.5 w-3.5" />
                À distance
              </span>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
