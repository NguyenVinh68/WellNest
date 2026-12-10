import { addDays, daysInMonth, startOfMonth, startOfWeek, WEEKDAY_SHORT, weekday } from "@shared/dates";
import { moodMeta, type JournalEntry } from "@shared/domain";
import { moodByDate } from "@shared/insights";
import { moodStep } from "./RhythmChart";

const FONT_COLOR = (score: number) => `var(--mood-ink-${moodStep(score)})`;

/** Lịch tâm trạng theo tháng. Ô có màu (thang xanh) + biểu tượng, nên không chỉ dựa vào màu. */
export function MoodCalendar({ month, journal, today, selected, onSelect, weekStartsOn = 1 }: { month: string; journal: JournalEntry[]; today: string; selected?: string | null; onSelect?: (d: string) => void; weekStartsOn?: 0 | 1 }) {
  const first = startOfMonth(month);
  const lead = (weekday(first) - weekStartsOn + 7) % 7;
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth(first) }, (_, i) => addDays(first, i))];
  while (cells.length % 7) cells.push(null);
  const mood = moodByDate(journal);
  const topMood = new Map<string, JournalEntry["mood"]>();
  for (const e of journal) if (e.mood && !topMood.has(e.date)) topMood.set(e.date, e.mood);
  const heads = Array.from({ length: 7 }, (_, i) => WEEKDAY_SHORT[(weekStartsOn + i) % 7]);
  void startOfWeek;
  return (
    <div role="group" aria-label={`Lịch tâm trạng tháng ${Number(month.slice(5, 7))}/${month.slice(0, 4)}`}>
      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-xs text-ink-2">{heads.map(h => <div key={h}>{h}</div>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const score = mood.get(d);
          const future = d > today;
          const m = moodMeta(topMood.get(d));
          return (
            <button
              key={d}
              type="button"
              disabled={future}
              onClick={() => onSelect?.(d)}
              aria-label={`${Number(d.slice(8))} tháng ${Number(d.slice(5, 7))}${m ? `, ${m.label}` : ", chưa ghi tâm trạng"}`}
              aria-pressed={selected === d}
              className="relative flex aspect-square min-h-9 flex-col items-center justify-center rounded-lg text-xs transition-[outline] disabled:opacity-35"
              style={score != null ? { background: `var(--mood-${moodStep(score)})`, color: FONT_COLOR(score) } : { border: "1px dashed var(--line)" }}
            >
              <span className="absolute left-1 top-0.5 text-[10px] opacity-80">{Number(d.slice(8))}</span>
              <span className="text-base leading-none" aria-hidden>{m?.emoji ?? ""}</span>
              {d === today && <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-hl" style={{ boxShadow: "0 0 0 1px var(--ink-2)" }} />}
              {selected === d && <span className="pointer-events-none absolute inset-0 rounded-lg outline-2 outline-offset-1 outline-accent" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
