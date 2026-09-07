import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canParentReviewTutor } from "@/lib/tutors";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "@/components/motion/reveal";
import { ContactTutorDialog } from "@/components/tutors/contact-tutor-dialog";
import { ReviewForm } from "@/components/tutors/review-form";
import { Star, MapPin, Video } from "lucide-react";

export default async function TutorDetailPage({
  params,
}: {
  params: Promise<{ tutorId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { tutorId } = await params;
  const tutor = await prisma.tutorProfile.findUnique({
    where: { id: tutorId },
    include: {
      user: true,
      reviews: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
  if (!tutor) notFound();

  const reviewerIds = [...new Set(tutor.reviews.map((r) => r.parentId))];
  const reviewers = await prisma.user.findMany({
    where: { id: { in: reviewerIds } },
    select: { id: true, name: true },
  });
  const reviewerName = new Map(reviewers.map((r) => [r.id, r.name]));

  const canReview =
    session.user.role === "PARENT" && (await canParentReviewTutor(session.user.id, tutor.id));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Reveal>
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-foreground">
                  {tutor.user.name}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                  {tutor.reviewCount > 0 ? (
                    <span className="flex items-center gap-1">
                      <Star className="h-4 w-4 fill-gold-400 text-gold-400" />
                      {tutor.avgRating.toFixed(1)} ({tutor.reviewCount} avis)
                    </span>
                  ) : (
                    <span>Pas encore d&apos;avis</span>
                  )}
                  {tutor.city && (
                    <span className="flex items-center gap-1">
                      <MapPin className="h-4 w-4" />
                      {tutor.city}
                    </span>
                  )}
                  {tutor.remote && (
                    <span className="flex items-center gap-1">
                      <Video className="h-4 w-4" />À distance
                    </span>
                  )}
                </div>
              </div>
              <Badge variant="accent" className="text-base">
                {tutor.hourlyRate} €/h
              </Badge>
            </div>

            <p className="mt-4 whitespace-pre-wrap text-sm text-foreground">{tutor.bio}</p>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {tutor.subjects.map((s) => (
                <Badge key={s} variant="secondary">
                  {s}
                </Badge>
              ))}
              {tutor.levels.map((l) => (
                <Badge key={l} variant="outline">
                  {l}
                </Badge>
              ))}
            </div>

            {session.user.role === "PARENT" && (
              <div className="mt-6">
                <ContactTutorDialog tutorId={tutor.id} tutorName={tutor.user.name} />
              </div>
            )}
          </CardContent>
        </Card>
      </Reveal>

      {canReview && (
        <Reveal delay={0.05}>
          <ReviewForm tutorId={tutor.id} />
        </Reveal>
      )}

      <Reveal delay={0.1}>
        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Avis ({tutor.reviews.length})
          </h2>
          {tutor.reviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun avis pour le moment.</p>
          ) : (
            <div className="space-y-3">
              {tutor.reviews.map((r) => (
                <Card key={r.id}>
                  <CardContent className="pt-4">
                    <div className="mb-1 flex items-center gap-2">
                      <div className="flex">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={
                              n <= r.rating
                                ? "h-3.5 w-3.5 fill-gold-400 text-gold-400"
                                : "h-3.5 w-3.5 text-muted-foreground"
                            }
                          />
                        ))}
                      </div>
                      <span className="text-xs font-medium text-foreground">
                        {reviewerName.get(r.parentId) ?? "Parent"}
                      </span>
                    </div>
                    {r.comment && <p className="text-sm text-muted-foreground">{r.comment}</p>}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </Reveal>
    </div>
  );
}
