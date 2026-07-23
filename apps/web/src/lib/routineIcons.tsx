import {
  Apple,
  BookOpen,
  Brain,
  Briefcase,
  Circle,
  Coffee,
  Cross,
  Droplet,
  Dumbbell,
  Footprints,
  Heart,
  Leaf,
  Moon,
  Music,
  Pencil,
  Phone,
  Pill,
  Sparkles,
  Sun,
  Target,
  type LucideIcon,
} from "lucide-react";

/** Ícones disponíveis para hábitos (chave salva no banco em routine_items.icon). */
export const ROUTINE_ICONS: Record<string, LucideIcon> = {
  heart: Heart,
  dumbbell: Dumbbell,
  water: Droplet,
  book: BookOpen,
  faith: Cross,
  sparkles: Sparkles,
  brain: Brain,
  coffee: Coffee,
  write: Pencil,
  music: Music,
  walk: Footprints,
  apple: Apple,
  meds: Pill,
  work: Briefcase,
  call: Phone,
  sun: Sun,
  moon: Moon,
  nature: Leaf,
  goal: Target,
};

/** Ordem em que os ícones aparecem no seletor. */
export const ROUTINE_ICON_KEYS = Object.keys(ROUTINE_ICONS);

export function RoutineIcon({
  name,
  size = 16,
  className,
}: {
  name: string | null;
  size?: number;
  className?: string;
}) {
  const Icon = (name && ROUTINE_ICONS[name]) || Circle;
  return <Icon size={size} className={className} />;
}
