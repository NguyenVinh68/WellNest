import { Apple, BookOpen, Coffee, Droplets, Dumbbell, Flower2, Footprints, Heart, Moon, Pill, PenLine, Sun, type LucideIcon } from "lucide-react";
import type { HabitIcon } from "@shared/domain";

export const HABIT_ICON_MAP: Record<HabitIcon, LucideIcon> = {
  drop: Droplets, walk: Footprints, book: BookOpen, dumbbell: Dumbbell, lotus: Flower2, apple: Apple,
  pill: Pill, sun: Sun, heart: Heart, pen: PenLine, coffee: Coffee, moon: Moon,
};
export const HABIT_ICON_LABEL: Record<HabitIcon, string> = {
  drop: "Giọt nước", walk: "Đi bộ", book: "Sách", dumbbell: "Tập luyện", lotus: "Thiền", apple: "Ăn uống",
  pill: "Thuốc/vitamin", sun: "Mặt trời", heart: "Trái tim", pen: "Viết", coffee: "Cà phê", moon: "Mặt trăng",
};
export function HabitGlyph({ icon, className, style }: { icon: string; className?: string; style?: React.CSSProperties }) {
  const Icon = HABIT_ICON_MAP[icon as HabitIcon] ?? Sun;
  return <Icon className={className} style={style} aria-hidden />;
}
