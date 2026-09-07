import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { searchTutors } from "@/lib/tutors";
import { TutorCard } from "@/components/tutors/tutor-card";
import { TutorFilterBar } from "@/components/tutors/tutor-filter-bar";
import { Card, CardContent } from "@/components/ui/card";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { UserSearch } from "lucide-react";

export default async function TutorsPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; level?: string; maxPrice?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const params = await searchParams;
  const tutors = await searchTutors({
    subject: params.subject,
    level: params.level,
    maxPrice: params.maxPrice ? Number(params.maxPrice) : undefined,
  });

  return (
    <div className="mx-auto max-w-5xl">
      <Reveal>
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold text-foreground">Répétiteurs</h1>
          <p className="text-sm text-muted-foreground">
            Trouvez le bon répétiteur pour votre enfant, par matière, niveau et tarif.
          </p>
        </div>
      </Reveal>

      <Reveal delay={0.05}>
        <div className="mb-6">
          <TutorFilterBar />
        </div>
      </Reveal>

      {tutors.length === 0 ? (
        <Reveal delay={0.1}>
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <UserSearch className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">
                Aucun répétiteur ne correspond à ces critères.
              </p>
            </CardContent>
          </Card>
        </Reveal>
      ) : (
        <Stagger className="grid gap-4 sm:grid-cols-2">
          {tutors.map((t) => (
            <StaggerItem key={t.id}>
              <TutorCard tutor={t} />
            </StaggerItem>
          ))}
        </Stagger>
      )}
    </div>
  );
}
