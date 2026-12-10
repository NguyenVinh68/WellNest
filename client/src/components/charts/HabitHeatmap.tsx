import { useState } from "react";
import { addDays, formatDayMonth, startOfWeek, WEEKDAY_LONG, weekday } from "@shared/dates";
import type { Habit } from "@shared/domain";
import { countOf, isDone, scheduledOn } from "@shared/insights";

/** Lịch ô: mỗi cột một tuần, mỗi hàng một thứ. Đậm = đã đạt mục tiêu, nhạt = làm một phần. */
export function HabitHeatmap({ habit, counts, today, weeks = 12, weekStartsOn = 1 }: { habit: Habit; counts: Map<string, number>; today: string; weeks?: number; weekStartsOn?: 0 | 1 }) {
  const [hover, setHover] = useState<string | null>(null);
  const start = addDays(startOfWeek(today, weekStartsOn), -(weeks - 1) * 7);
  const cell = 14, gap = 3;
  const cols = Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, r) => addDays(start, w * 7 + r)));
  const order = weekStartsOn === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
  const info = (date: string) => {
    const c = countOf(counts, habit.id, date);
    if (!scheduledOn(habit, date)) return `${WEEKDAY_LONG[weekday(date)]} ${formatDayMonth(date)} – ngoài lịch`;
    return `${WEEKDAY_LONG[weekday(date)]} ${formatDayMonth(date)}: ${c}/${habit.target}${habit.unit ? " " + habit.unit : ""}`;
  };
  return (
    <div>
      <svg width={weeks * (cell + gap)} height={7 * (cell + gap)} role="img" aria-label={`Lịch ${weeks} tuần của thói quen ${habit.name}`} className="block max-w-full">
        {cols.map((col, w) =>
          col.map((date, r) => {
            if (date > today) return null;
            const c = countOf(counts, habit.id, date);
            const sched = scheduledOn(habit, date);
            const done = isDone(habit, c);
            const style = !sched ? { fill: "none", stroke: "var(--line)", strokeDasharray: "2 2" } : done ? { fill: habit.color } : c > 0 ? { fill: `color-mix(in srgb, ${habit.color} 42%, var(--surface))` } : { fill: "var(--grid)" };
            return <rect key={date} x={w * (cell + gap)} y={r * (cell + gap)} width={cell} height={cell} rx={3} style={style} onPointerEnter={() => setHover(date)} onPointerLeave={() => setHover(null)}><title>{info(date)}</title></rect>;
          }),
        )}
      </svg>
      <p className="hint mt-1 min-h-5" aria-live="polite">{hover ? info(hover) : "Rê chuột vào một ô để xem chi tiết"}</p>
      <span className="sr-only">{order.length} hàng thứ trong tuần</span>
    </div>
  );
}
