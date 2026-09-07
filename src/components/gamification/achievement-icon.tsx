import { ClipboardCheck, Flame, Sparkles, Trophy, Award, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  "clipboard-check": ClipboardCheck,
  flame: Flame,
  sparkles: Sparkles,
  trophy: Trophy,
};

export function AchievementIcon({ iconKey, className }: { iconKey: string; className?: string }) {
  const Icon = ICONS[iconKey] ?? Award;
  return <Icon className={className} />;
}
