import type { Role } from "@prisma/client";
import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  Archive,
  Sparkles,
  MessagesSquare,
  Trophy,
  Building2,
  Flag,
  CalendarDays,
  UserSearch,
  Inbox,
  UserCircle,
  Contact,
  School,
  NotebookPen,
  FileText,
  ClipboardCheck,
  Gavel,
  CalendarClock,
  Wallet,
  Megaphone,
  BriefcaseBusiness,
  Layers,
  CreditCard,
  Receipt,
  HandCoins,
  BookOpenCheck,
  Baby,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

const dashboard: NavItem = { label: "Tableau de bord", href: "/dashboard", icon: LayoutDashboard };

export const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  SCHOOL_ADMIN: [
    dashboard,
    { label: "Élèves", href: "/gestion/eleves", icon: Contact },
    { label: "Classes", href: "/gestion/classes", icon: School },
    { label: "Notes", href: "/gestion/notes", icon: NotebookPen },
    { label: "Bulletins", href: "/gestion/bulletins", icon: FileText },
    { label: "Présences", href: "/gestion/presences", icon: ClipboardCheck },
    { label: "Discipline", href: "/gestion/discipline", icon: Gavel },
    { label: "Emplois du temps", href: "/gestion/emploi-du-temps", icon: CalendarClock },
    { label: "Finances", href: "/finances", icon: Wallet },
    { label: "Communication", href: "/gestion/communication", icon: Megaphone },
    { label: "Personnel", href: "/gestion/personnel", icon: BriefcaseBusiness },
    { label: "Année & matières", href: "/gestion/structure", icon: Layers },
    { label: "Abonnement", href: "/gestion/abonnement", icon: CreditCard },
    { label: "Cours en ligne", href: "/classes", icon: GraduationCap },
    { label: "Utilisateurs", href: "/admin/users", icon: Users },
    { label: "École", href: "/admin/school", icon: Building2 },
    { label: "Signalements", href: "/admin/reports", icon: Flag },
  ],
  SECRETARY: [
    dashboard,
    { label: "Élèves", href: "/gestion/eleves", icon: Contact },
    { label: "Classes", href: "/gestion/classes", icon: School },
    { label: "Présences", href: "/gestion/presences", icon: ClipboardCheck },
    { label: "Discipline", href: "/gestion/discipline", icon: Gavel },
    { label: "Bulletins", href: "/gestion/bulletins", icon: FileText },
    { label: "Emplois du temps", href: "/gestion/emploi-du-temps", icon: CalendarClock },
    { label: "Communication", href: "/gestion/communication", icon: Megaphone },
  ],
  ACCOUNTANT: [
    dashboard,
    { label: "Finances", href: "/finances", icon: Wallet },
    { label: "Encaisser", href: "/finances/paiements", icon: HandCoins },
    { label: "Débiteurs", href: "/finances/debiteurs", icon: Receipt },
    { label: "Frais scolaires", href: "/finances/frais", icon: Layers },
    { label: "Caisse du jour", href: "/finances/caisse", icon: CreditCard },
  ],
  TEACHER: [
    dashboard,
    { label: "Mes classes", href: "/classes", icon: GraduationCap },
    { label: "Saisie des notes", href: "/gestion/notes", icon: NotebookPen },
    { label: "Appel", href: "/gestion/presences", icon: ClipboardCheck },
    { label: "Emploi du temps", href: "/gestion/emploi-du-temps", icon: CalendarClock },
    { label: "Calendrier", href: "/calendar", icon: CalendarDays },
    { label: "Banque d'épreuves", href: "/exam-bank", icon: Archive },
  ],
  STUDENT: [
    dashboard,
    { label: "Mon bulletin", href: "/mon-espace", icon: BookOpenCheck },
    { label: "Mes classes", href: "/classes", icon: GraduationCap },
    { label: "IA Tutrice", href: "/tutor-ai", icon: Sparkles },
    { label: "Banque d'épreuves", href: "/exam-bank", icon: Archive },
    { label: "Chat", href: "/chat/discovery", icon: MessagesSquare },
    { label: "Succès", href: "/achievements", icon: Trophy },
  ],
  PARENT: [
    dashboard,
    { label: "Mes enfants", href: "/mes-enfants", icon: Baby },
    { label: "Répétiteurs", href: "/tutors", icon: UserSearch },
  ],
  TUTOR: [
    dashboard,
    { label: "Demandes reçues", href: "/tutor-inbox", icon: Inbox },
    { label: "Mon profil", href: "/tutor-profile", icon: UserCircle },
  ],
};

export const ROLE_LABEL: Record<Role, string> = {
  SCHOOL_ADMIN: "Admin d'école",
  TEACHER: "Enseignant",
  STUDENT: "Élève",
  PARENT: "Parent",
  TUTOR: "Répétiteur",
  ACCOUNTANT: "Économe / Intendant",
  SECRETARY: "Secrétariat",
};
