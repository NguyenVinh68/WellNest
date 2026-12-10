import { useMemo } from "react";
import { addDays, dateRange } from "@shared/dates";
import type { Bundle, MoodKey } from "@shared/domain";
import { countMap, moodByDate, sleepByDate } from "@shared/insights";
import type { RhythmDay } from "@/components/charts/RhythmChart";

/** Các bảng tra dựng một lần từ bundle, dùng chung cho nhiều trang. */
export function useDerived(b: Bundle) {
  return useMemo(() => ({
    counts: countMap(b.habitLogs),
    mood: moodByDate(b.journal),
    sleep: sleepByDate(b.sleep),
    activeHabits: b.habits.filter(h => !h.archived),
  }), [b.habitLogs, b.journal, b.sleep, b.habits]);
}

export function rhythmDays(b: Bundle, today: string, days: number): RhythmDay[] {
  const mood = moodByDate(b.journal);
  const sleep = sleepByDate(b.sleep);
  // Cảm xúc nổi bật nhất trong ngày: lấy cảm xúc của mục mới nhất
  const keyOf = new Map<string, MoodKey>();
  for (const e of b.journal) if (e.mood && !keyOf.has(e.date)) keyOf.set(e.date, e.mood);
  return dateRange(addDays(today, -(days - 1)), today).map(date => {
    const s = sleep.get(date);
    const m = mood.get(date) ?? null;
    return { date, sleepMin: s?.durationMin ?? null, quality: s?.quality ?? null, mood: m, moodKey: keyOf.get(date) ?? null };
  });
}
