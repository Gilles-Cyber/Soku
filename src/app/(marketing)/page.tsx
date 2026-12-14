import Link from "next/link";
import {
  GraduationCap,
  Sparkles,
  Archive,
  Users,
  MessagesSquare,
  Trophy,
  ClipboardList,
  FileText,
  UserCheck,
  CalendarDays,
  Wallet,
  MessageCircle,
  IdCard,
  LayoutDashboard,
  Check,
} from "lucide-react";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";
import { HeroBackground } from "@/components/marketing/hero-background";
import { PLANS } from "@/lib/billing/plans";

const gestion = [
  {
    icon: ClipboardList,
    title: "Élèves & inscriptions",
    description: "Matricules automatiques, fiches élèves avec photo et parents, import CSV, réinscriptions en lot avec suggestions de passage.",
  },
  {
    icon: FileText,
    title: "Notes & bulletins",
    description: "Saisie rapide au clavier par séquence, moyennes coefficientées, rangs, appréciations et bulletins A4 de toute une classe à imprimer.",
  },
  {
    icon: UserCheck,
    title: "Présences & discipline",
    description: "Appel par classe, justification des absences, avertissements, blâmes, consignes et exclusions visibles des parents.",
  },
  {
    icon: CalendarDays,
    title: "Emplois du temps",
    description: "Grille hebdomadaire par classe, détection des conflits d'enseignants et vue personnelle de chaque professeur.",
  },
  {
    icon: Wallet,
    title: "Frais de scolarité",
    description: "Inscription, APEE, tranches : encaissements espèces ou Mobile Money, reçus numérotés, débiteurs et caisse du jour.",
  },
  {
    icon: MessageCircle,
    title: "Parents & WhatsApp",
    description: "Portail parent (avec ou sans compte), annonces de l'établissement et messages WhatsApp préremplis, sans API payante.",
  },
  {
    icon: IdCard,
    title: "Cartes scolaires",
    description: "Cartes d'identité scolaire imprimables avec photo et QR code de vérification de l'inscription.",
  },
  {
    icon: LayoutDashboard,
    title: "Tableau de bord direction",
    description: "Effectifs par classe et par sexe, taux de recouvrement, impayés, moyennes par classe et élèves les plus absents.",
  },
];

const roles = [
  "Direction : tout l'établissement",
  "Secrétariat : élèves, classes, présences, discipline, communication",
  "Économe : frais, encaissements et rapports financiers",
  "Enseignants : notes et appel de leurs classes et matières",
  "Parents et élèves : consultation en lecture seule",
];

const formatPrice = (n: number) => `${new Intl.NumberFormat("fr-FR").format(n).replace(/\u202f|\u00a0/g, " ")} FCFA`;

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
        <HeroBackground />
        <div className="relative mx-auto max-w-5xl px-6 py-24 text-center sm:py-32">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium text-muted-foreground shadow-sm">
              <Sparkles className="h-4 w-4 text-petrol-500" />
              Pédagogie + gestion d&apos;établissement
            </span>
          </Reveal>
          <Reveal delay={0.08}>
            <h1 className="mt-8 text-balance font-display text-5xl font-bold tracking-tight text-foreground sm:text-6xl">
              L&apos;école, <span className="text-primary">en mieux</span>.
            </h1>
          </Reveal>
          <Reveal delay={0.16}>
            <p className="mx-auto mt-6 max-w-2xl text-balance text-lg text-muted-foreground">
              SOKU réunit la gestion de votre établissement (élèves, notes et
              bulletins, présences, frais de scolarité, parents) et la
              pédagogie en ligne (cours, devoirs, IA tutrice, banque
              d&apos;épreuves) dans une seule application pensée pour les
              collèges et lycées du Cameroun.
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

      <section className="mx-auto max-w-6xl px-6 pb-20" aria-labelledby="gestion-titre">
        <Reveal>
          <h2 id="gestion-titre" className="text-balance font-display text-3xl font-bold text-foreground">
            Gestion d&apos;établissement
          </h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Du premier jour d&apos;inscription au conseil de classe, avec les libellés de votre établissement
            (trimestres, séquences, francophone ou anglophone).
          </p>
        </Reveal>
        <Stagger className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {gestion.map((feature) => (
            <StaggerItem key={feature.title}>
              <Card className="h-full">
                <CardContent className="pt-6">
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brown-50 text-brown-600">
                    <feature.icon className="h-5 w-5" aria-hidden />
                  </div>
                  <CardTitle>{feature.title}</CardTitle>
                  <CardDescription className="mt-2">{feature.description}</CardDescription>
                </CardContent>
              </Card>
            </StaggerItem>
          ))}
        </Stagger>
        <Reveal>
          <div className="mt-8 rounded-2xl border border-border bg-card p-6">
            <h3 className="font-display text-lg font-bold">Chacun voit ce qui le concerne</h3>
            <ul className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
              {roles.map((r) => (
                <li key={r} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-olive-600" aria-hidden />
                  {r}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-20" aria-labelledby="pedagogie-titre">
        <Reveal>
          <h2 id="pedagogie-titre" className="text-balance font-display text-3xl font-bold text-foreground">
            Pédagogie en ligne
          </h2>
        </Reveal>
        <Stagger className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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

      <section id="tarifs" className="mx-auto max-w-6xl px-6 pb-24" aria-labelledby="tarifs-titre">
        <Reveal>
          <h2 id="tarifs-titre" className="text-balance font-display text-3xl font-bold text-foreground">
            Tarifs de la gestion d&apos;établissement
          </h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Abonnement mensuel sans engagement, payable par Mobile Money. Le nombre d&apos;élèves inscrits sur
            l&apos;année active détermine l&apos;offre.
          </p>
        </Reveal>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {(["DECOUVERTE", "ETABLISSEMENT", "GRAND_ETABLISSEMENT"] as const).map((code) => {
            const plan = PLANS[code];
            return (
              <Card key={code} className={code === "ETABLISSEMENT" ? "border-primary" : undefined}>
                <CardContent className="flex h-full flex-col pt-6">
                  <CardTitle>{plan.name}</CardTitle>
                  <p className="mt-3 font-display text-3xl font-bold text-primary">
                    {plan.priceXaf ? formatPrice(plan.priceXaf) : "Gratuit"}
                  </p>
                  <p className="text-sm text-muted-foreground">{plan.priceXaf ? "par mois" : "sans limite de durée"}</p>
                  <p className="mt-4 flex-1 text-sm">
                    {plan.maxStudents ? `Jusqu'à ${plan.maxStudents} élèves` : "Élèves illimités"} · toutes les fonctionnalités
                  </p>
                  <Link
                    href="/register"
                    className="mt-6 rounded-lg bg-primary px-4 py-2 text-center text-sm font-semibold text-primary-foreground transition hover:bg-brown-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    {plan.priceXaf ? "Commencer" : "Essayer gratuitement"}
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </>
  );
}
