import { sleepDurationMin, minToTime, timeToMin } from "@shared/dates";
import type { BundleInput, MoodKey } from "@shared/domain";

/** Nhãn cảm xúc của WellNote cũ → khóa cảm xúc của WellNest. */
const MOOD_MAP: Record<string, MoodKey> = {
  "vui vẻ": "vui", "bình yên": "binhyen", "ổn": "on", "bình thường": "on", "căng thẳng": "cangthang", "mệt mỏi": "metmoi", "buồn": "buon",
};
const LEGACY_HABITS: Record<string, { name: string; icon: "drop" | "walk" | "book"; color: string; unit: string; target: number; step: number }> = {
  water: { name: "Uống nước", icon: "drop", color: "#257de0", unit: "cốc", target: 8, step: 1 },
  walk: { name: "Đi bộ", icon: "walk", color: "#00b894", unit: "phút", target: 30, step: 10 },
  read: { name: "Đọc sách", icon: "book", color: "#6a4ce2", unit: "phút", target: 15, step: 5 },
};

type Legacy = { kind?: string; date?: string; title?: string; body?: string; mood?: string; sleepHours?: number; quality?: number; bedtime?: string; wakeTime?: string; habitId?: string; completed?: boolean };
const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isTime = (s: unknown): s is string => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** Chuyển mảng `wellnote-entries-v1` (localStorage của bản gốc) sang gói dữ liệu WellNest. */
export function fromLegacyEntries(raw: unknown): BundleInput {
  if (!Array.isArray(raw)) throw new Error("Tệp không đúng định dạng WellNote cũ (cần một mảng các mục).");
  const out: BundleInput = { version: 2, habits: [], habitLogs: [], journal: [], sleep: [] };
  const usedHabits = new Set<string>();
  for (const e of raw as Legacy[]) {
    if (!e || !isDate(e.date)) continue;
    const mood = MOOD_MAP[(e.mood ?? "").trim().toLowerCase()] ?? null;
    if (e.kind === "journal") {
      out.journal.push({ date: e.date, kind: "note", title: (e.title ?? "").slice(0, 180), body: (e.body ?? "").slice(0, 5000), mood, energy: null, stress: null, tags: [] });
    } else if (e.kind === "sleep") {
      let bed = e.bedtime, wake = e.wakeTime;
      if (!isTime(bed) || !isTime(wake)) {
        if (typeof e.sleepHours !== "number" || e.sleepHours <= 0 || e.sleepHours > 16) continue;
        wake = "06:30";
        bed = minToTime(timeToMin(wake) - Math.round(e.sleepHours * 60));
      }
      if (bed === wake || sleepDurationMin(bed, wake) > 16 * 60) continue;
      out.sleep.push({ date: e.date, bedtime: bed, wakeTime: wake, quality: Math.min(5, Math.max(1, Math.round(e.quality ?? 3))), note: (e.body ?? "").slice(0, 500) });
    } else if (e.kind === "habit" && e.habitId && LEGACY_HABITS[e.habitId] && e.completed) {
      usedHabits.add(e.habitId);
      out.habitLogs.push({ habitId: e.habitId, date: e.date, count: LEGACY_HABITS[e.habitId].target });
    }
  }
  for (const id of usedHabits) out.habits.push({ id, ...LEGACY_HABITS[id], days: "1111111", archived: false });
  return out;
}
