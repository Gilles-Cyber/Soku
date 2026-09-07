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
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

export const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  SCHOOL_ADMIN: [
    { label: "Tableau de bord", href: "/dashboard", icon: LayoutDashboard },
    { label: "Classes", href: "/classes", icon: GraduationCap },
    { label: "Utilisateurs", href: "/admin/users", icon: Users },
    { label: "École", href: "/admin/school", icon: Building2 },
    { label: "Signalements", href: "/admin/reports", icon: Flag },
  ],
  TEACHER: [
    { label: "Tableau de bord", href: "/dashboard", icon: LayoutDashboard },
    { label: "Mes classes", href: "/classes", icon: GraduationCap },
    { label: "Calendrier", href: "/calendar", icon: CalendarDays },
    { label: "Banque d'épreuves", href: "/exam-bank", icon: Archive },
  ],
  STUDENT: [
    { label: "Tableau de bord", href: "/dashboard", icon: LayoutDashboard },
    { label: "Mes classes", href: "/classes", icon: GraduationCap },
    { label: "IA Tutrice", href: "/tutor-ai", icon: Sparkles },
    { label: "Banque d'épreuves", href: "/exam-bank", icon: Archive },
    { label: "Chat", href: "/chat/discovery", icon: MessagesSquare },
    { label: "Succès", href: "/achievements", icon: Trophy },
  ],
  PARENT: [
    { label: "Tableau de bord", href: "/dashboard", icon: LayoutDashboard },
    { label: "Répétiteurs", href: "/tutors", icon: UserSearch },
  ],
  TUTOR: [
    { label: "Tableau de bord", href: "/dashboard", icon: LayoutDashboard },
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
};
