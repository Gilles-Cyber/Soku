import Link from "next/link";
import {
  GraduationCap,
  Sparkles,
  Archive,
  Users,
  MessagesSquare,
  Trophy,
} from "lucide-react";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";

const features = [
  {
    icon: GraduationCap,
    title: "Classes & devoirs",
    description:
      "Cours, annonces, matériels, devoirs, rendus, notation par rubriques et carnet de notes — tout ce que fait Google Classroom, en mieux.",
    color: "text-brown-600 bg-brown-50",
  },
  {
    icon: Sparkles,
    title: "IA tutrice",
    description:
      "Un tuteur IA disponible à toute heure, matière par matière, qui guide l'élève vers la réponse au lieu de la lui donner.",
    color: "text-petrol-600 bg-petrol-50",
  },
  {
    icon: Archive,
    title: "Banque d'épreuves",
    description:
      "Des années d'épreuves archivées, filtrables par matière, niveau et établissement, prêtes à réviser.",
    color: "text-olive-600 bg-olive-50",
  },
  {
    icon: Users,
    title: "Espace parents & répétiteurs",
    description:
      "Les parents suivent les notes de leurs enfants et trouvent le bon répétiteur en quelques clics.",
    color: "text-brown-600 bg-brown-50",
  },
  {
    icon: MessagesSquare,
    title: "Chat inter-écoles",
    description:
      "Discussions de classe et salons ouverts entre élèves d'écoles différentes, avec signalement et blocage intégrés.",
    color: "text-petrol-600 bg-petrol-50",
  },
  {
    icon: Trophy,
    title: "Gamification",
    description:
      "XP, séries, badges et classements pour donner envie de revenir apprendre chaque jour.",
    color: "text-olive-600 bg-olive-50",
  },
];

export default function MarketingHome() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 left-1/2 h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-gradient-soku opacity-20 blur-3xl"
        />
        <div className="relative mx-auto max-w-5xl px-6 py-24 text-center sm:py-32">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium text-muted-foreground shadow-sm">
              <Sparkles className="h-4 w-4 text-petrol-500" />
              La plateforme qui devient indispensable à votre école
            </span>
          </Reveal>
          <Reveal delay={0.08}>
            <h1 className="mt-8 text-balance font-display text-5xl font-bold tracking-tight text-foreground sm:text-6xl">
              L&apos;école, <span className="text-primary">en mieux</span>.
            </h1>
          </Reveal>
          <Reveal delay={0.16}>
            <p className="mx-auto mt-6 max-w-2xl text-balance text-lg text-muted-foreground">
              SOKU réunit les cours, les devoirs, une IA tutrice, une banque
              d&apos;épreuves, un espace parents avec annuaire de répétiteurs,
              et un chat inter-écoles — dans une seule application pensée
              pour les écoles.
            </p>
          </Reveal>
          <Reveal delay={0.24}>
            <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/register"
                className="w-full rounded-lg bg-primary px-6 py-3 text-base font-semibold text-primary-foreground shadow-md transition hover:bg-brown-700 hover:shadow-lg sm:w-auto"
              >
                Créer mon compte
              </Link>
              <Link
                href="/login"
                className="w-full rounded-lg border border-border bg-card px-6 py-3 text-base font-semibold text-foreground transition hover:bg-muted sm:w-auto"
              >
                J&apos;ai déjà un compte
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <Stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <StaggerItem key={feature.title}>
              <Card className="h-full transition hover:-translate-y-1 hover:shadow-lg">
                <CardContent className="pt-6">
                  <div
                    className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl ${feature.color}`}
                  >
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <CardTitle>{feature.title}</CardTitle>
                  <CardDescription className="mt-2">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            </StaggerItem>
          ))}
        </Stagger>
      </section>
    </>
  );
}
