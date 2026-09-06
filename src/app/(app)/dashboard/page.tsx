import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Reveal } from "@/components/motion/reveal";
import { ROLE_LABEL } from "@/lib/nav";

const WELCOME_COPY: Record<string, { title: string; subtitle: string }> = {
  SCHOOL_ADMIN: {
    title: "Pilotez votre école",
    subtitle: "Créez des classes, invitez des enseignants et suivez l'activité.",
  },
  TEACHER: {
    title: "Prêt pour vos classes ?",
    subtitle: "Créez une classe, postez un devoir, et notez vos élèves.",
  },
  STUDENT: {
    title: "Prêt à apprendre aujourd'hui ?",
    subtitle: "Rejoignez une classe, discutez avec l'IA tutrice, ou continuez votre série.",
  },
  PARENT: {
    title: "Suivez la réussite de votre enfant",
    subtitle: "Consultez ses notes et trouvez le bon répétiteur.",
  },
  TUTOR: {
    title: "Faites-vous connaître",
    subtitle: "Complétez votre profil pour recevoir des demandes de parents.",
  },
};

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const copy = WELCOME_COPY[session.user.role];

  return (
    <div className="mx-auto max-w-5xl">
      <Reveal>
        <div className="mb-8 rounded-2xl bg-gradient-soku p-8 text-white shadow-lg">
          <p className="text-sm font-medium text-white/80">
            {ROLE_LABEL[session.user.role]} · {session.user.name}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold">{copy.title}</h1>
          <p className="mt-2 max-w-xl text-white/90">{copy.subtitle}</p>
        </div>
      </Reveal>

      <Reveal delay={0.1}>
        <Card>
          <CardHeader>
            <CardTitle>Phase 0 — Fondations</CardTitle>
            <CardDescription>
              L&apos;authentification, les rôles et le système de design SOKU sont en place.
              Les classes, devoirs, l&apos;IA tutrice, la banque d&apos;épreuves, le chat et la
              gamification arrivent dans les prochaines phases.
            </CardDescription>
          </CardHeader>
        </Card>
      </Reveal>
    </div>
  );
}
