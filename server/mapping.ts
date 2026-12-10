import { and, asc, desc, eq } from "drizzle-orm";
import { habitLogs, habits, journalEntries, sleepLogs, type UserRow } from "../drizzle/schema";
import { defaultSettings, MOOD_KEYS, settingsSchema, type Bundle, type Habit, type HabitIcon, type JournalEntry, type MoodKey, type Settings, type SleepLog } from "@shared/domain";
import type { Db } from "./db";

type HabitRow = typeof habits.$inferSelect;
type JournalRow = typeof journalEntries.$inferSelect;
type SleepRow = typeof sleepLogs.$inferSelect;

export const toHabit = (r: HabitRow): Habit => ({
  id: String(r.id), name: r.name, icon: r.icon as HabitIcon, color: r.color, unit: r.unit, target: r.target, step: r.step,
  days: r.days, sortOrder: r.sortOrder, archived: r.archivedAt != null,
});

function parseTags(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export const toJournal = (r: JournalRow): JournalEntry => ({
  id: String(r.id), date: r.date, kind: r.kind, title: r.title, body: r.body,
  mood: (MOOD_KEYS as readonly string[]).includes(r.mood ?? "") ? (r.mood as MoodKey) : null,
  energy: r.energy, stress: r.stress, tags: parseTags(r.tags), createdAt: r.createdAt.toISOString(),
});

export const toSleep = (r: SleepRow): SleepLog => ({ id: String(r.id), date: r.date, bedtime: r.bedtime, wakeTime: r.wakeTime, durationMin: r.durationMin, quality: r.quality, note: r.note });

export function parseSettings(raw: string | null): Settings {
  if (!raw) return defaultSettings();
  try {
    return settingsSchema.parse(JSON.parse(raw));
  } catch {
    return defaultSettings();
  }
}

/** Toàn bộ dữ liệu của một người dùng, đúng dạng Bundle mà client và phần phân tích dùng. */
export async function loadBundle(db: Db, user: UserRow, opts: { sinceDate?: string } = {}): Promise<Bundle> {
  const uid = user.id;
  const [h, logs, j, s] = await Promise.all([
    db.select().from(habits).where(eq(habits.userId, uid)).orderBy(asc(habits.sortOrder), asc(habits.id)),
    db.select({ habitId: habitLogs.habitId, date: habitLogs.date, count: habitLogs.count }).from(habitLogs).where(eq(habitLogs.userId, uid)).orderBy(desc(habitLogs.date)).limit(60_000),
    db.select().from(journalEntries).where(eq(journalEntries.userId, uid)).orderBy(desc(journalEntries.date), desc(journalEntries.id)).limit(20_000),
    db.select().from(sleepLogs).where(eq(sleepLogs.userId, uid)).orderBy(desc(sleepLogs.date)).limit(20_000),
  ]);
  const since = opts.sinceDate;
  return {
    version: 2,
    settings: parseSettings(user.settings),
    habits: h.map(toHabit),
    habitLogs: logs.filter(l => !since || l.date >= since).map(l => ({ habitId: String(l.habitId), date: l.date, count: l.count })),
    journal: j.filter(r => !since || r.date >= since).map(toJournal),
    sleep: s.filter(r => !since || r.date >= since).map(toSleep),
  };
}

export { and, eq };
