import { z } from "zod";
import { ISO_DATE_RE, TIME_RE, isIsoDate } from "./dates";

export const APP_NAME = "WellNest";
export const APP_TAGLINE = "Sổ tay chăm sóc bản thân";

/* ───── Tâm trạng ───── */

export const MOODS = [
  { key: "vui", label: "Vui vẻ", emoji: "😄", score: 5 },
  { key: "binhyen", label: "Bình yên", emoji: "😌", score: 4 },
  { key: "on", label: "Ổn", emoji: "🙂", score: 3 },
  { key: "metmoi", label: "Mệt mỏi", emoji: "😴", score: 2 },
  { key: "cangthang", label: "Căng thẳng", emoji: "😣", score: 2 },
  { key: "buon", label: "Buồn", emoji: "😢", score: 1 },
] as const;
export type MoodKey = (typeof MOODS)[number]["key"];
export const MOOD_KEYS = MOODS.map(m => m.key) as unknown as [MoodKey, ...MoodKey[]];
export const moodMeta = (key: string | null | undefined) => MOODS.find(m => m.key === key);

/* ───── Thói quen ───── */

export const HABIT_ICONS = ["drop", "walk", "book", "dumbbell", "lotus", "apple", "pill", "sun", "heart", "pen", "coffee", "moon"] as const;
export type HabitIcon = (typeof HABIT_ICONS)[number];
/** Bảng màu phân loại đã được kiểm tra độ phân biệt (xem README → Thiết kế). */
export const HABIT_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"] as const;

/* ───── Cài đặt ───── */

export const settingsSchema = z.object({
  sleepGoalHours: z.number("Mục tiêu giấc ngủ phải là một con số").min(4, "Mục tiêu giấc ngủ cần từ 4 đến 12 giờ").max(12, "Mục tiêu giấc ngủ cần từ 4 đến 12 giờ").default(8),
  theme: z.enum(["system", "light", "dark"]).default("system"),
  weekStartsOn: z.union([z.literal(0), z.literal(1)]).default(1),
  quietHours: z
    .object({ enabled: z.boolean().default(true), start: z.string().regex(TIME_RE).default("22:30"), end: z.string().regex(TIME_RE).default("07:00") })
    .prefault({}),
  reminders: z
    .object({
      water: z.object({ enabled: z.boolean().default(false), intervalMin: z.number().int().min(30).max(360).default(120) }).prefault({}),
      habits: z.object({ enabled: z.boolean().default(false), time: z.string().regex(TIME_RE).default("20:30") }).prefault({}),
      sleep: z.object({ enabled: z.boolean().default(false), time: z.string().regex(TIME_RE).default("22:00") }).prefault({}),
    })
    .prefault({}),
});
export type Settings = z.infer<typeof settingsSchema>;
export const defaultSettings = (): Settings => settingsSchema.parse({});

/* ───── Thực thể (dạng dùng chung ở client + server) ───── */

export type JournalKind = "note" | "checkin";
export type JournalEntry = {
  id: string;
  date: string;
  kind: JournalKind;
  title: string;
  body: string;
  mood: MoodKey | null;
  energy: number | null;
  stress: number | null;
  tags: string[];
  createdAt: string;
};
export type SleepLog = { id: string; date: string; bedtime: string; wakeTime: string; durationMin: number; quality: number; note: string };
export type Habit = {
  id: string;
  name: string;
  icon: HabitIcon;
  color: string;
  unit: string;
  target: number;
  step: number;
  /** 7 ký tự 0/1, chỉ số 0 = Chủ nhật. "1111111" = mỗi ngày */
  days: string;
  sortOrder: number;
  archived: boolean;
};
export type HabitLog = { habitId: string; date: string; count: number };

export type Bundle = {
  version: 2;
  exportedAt?: string;
  settings: Settings;
  habits: Habit[];
  habitLogs: HabitLog[];
  journal: JournalEntry[];
  sleep: SleepLog[];
};

export const emptyBundle = (): Bundle => ({ version: 2, settings: defaultSettings(), habits: [], habitLogs: [], journal: [], sleep: [] });

/* ───── Schema nhập liệu (dùng chung để client kiểm tra trước, server kiểm tra lại) ───── */

const isoDate = z.string().refine(isIsoDate, "Ngày không hợp lệ");
const time = z.string().regex(TIME_RE, "Giờ không hợp lệ (HH:MM)");
const tagList = z
  .array(z.string().trim().min(1).max(24))
  .max(8)
  .transform(tags => Array.from(new Set(tags.map(t => t.replace(/^#/, "").toLowerCase()))));

export const journalInput = z
  .object({
    id: z.string().optional(),
    date: isoDate,
    kind: z.enum(["note", "checkin"]).default("note"),
    title: z.string().trim().max(180).default(""),
    body: z.string().max(5000).default(""),
    mood: z.enum(MOOD_KEYS).nullable().default(null),
    energy: z.number().int().min(1).max(5).nullable().default(null),
    stress: z.number().int().min(1).max(5).nullable().default(null),
    tags: tagList.default([]),
  })
  .refine(v => v.title || v.body.trim() || v.mood, { message: "Hãy chọn cảm xúc hoặc viết vài dòng", path: ["body"] });
export type JournalInput = z.infer<typeof journalInput>;

export const sleepInput = z.object({
  date: isoDate,
  bedtime: time,
  wakeTime: time,
  quality: z.number().int().min(1).max(5),
  note: z.string().trim().max(500).default(""),
});
export type SleepInput = z.infer<typeof sleepInput>;

export const habitInput = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Hãy đặt tên cho thói quen").max(80),
  icon: z.enum(HABIT_ICONS).default("sun"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Màu không hợp lệ").default(HABIT_COLORS[0]),
  unit: z.string().trim().max(24, "Đơn vị tối đa 24 ký tự").default(""),
  target: z.number("Mục tiêu phải là số").int("Mục tiêu phải là số nguyên").min(1, "Mục tiêu cần từ 1 đến 1000").max(1000, "Mục tiêu cần từ 1 đến 1000").default(1),
  step: z.number("Bước cộng phải là số").int("Bước cộng phải là số nguyên").min(1, "Mỗi lần bấm + cần từ 1 đến 1000").max(1000, "Mỗi lần bấm + cần từ 1 đến 1000").default(1),
  days: z.string().regex(/^[01]{7}$/).refine(v => v.includes("1"), "Chọn ít nhất một ngày").default("1111111"),
});
export type HabitInput = z.infer<typeof habitInput>;

export const habitCountInput = z.object({ habitId: z.string(), date: isoDate, count: z.number().int().min(0).max(100000) });

/** Gói dữ liệu khi nhập từ tệp sao lưu / từ thiết bị khách. Id được bỏ qua. */
export const bundleSchema = z.object({
  version: z.literal(2),
  settings: settingsSchema.optional(),
  habits: z
    .array(
      z.object({
        id: z.string().max(64),
        name: z.string().trim().min(1).max(80),
        icon: z.enum(HABIT_ICONS).catch("sun"),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/).catch(HABIT_COLORS[0]),
        unit: z.string().max(24).catch(""),
        target: z.number().int().min(1).max(1000).catch(1),
        step: z.number().int().min(1).max(1000).catch(1),
        days: z.string().regex(/^[01]{7}$/).catch("1111111"),
        archived: z.boolean().catch(false),
      }),
    )
    .max(100),
  habitLogs: z.array(z.object({ habitId: z.string().max(64), date: isoDate, count: z.number().int().min(0).max(100000) })).max(60000),
  journal: z
    .array(
      z.object({
        date: isoDate,
        kind: z.enum(["note", "checkin"]).catch("note"),
        title: z.string().max(180).catch(""),
        body: z.string().max(5000).catch(""),
        mood: z.enum(MOOD_KEYS).nullable().catch(null),
        energy: z.number().int().min(1).max(5).nullable().catch(null),
        stress: z.number().int().min(1).max(5).nullable().catch(null),
        tags: z.array(z.string().max(24)).max(8).catch([]),
      }),
    )
    .max(20000),
  sleep: z
    .array(z.object({ date: isoDate, bedtime: time, wakeTime: time, quality: z.number().int().min(1).max(5).catch(3), note: z.string().max(500).catch("") }))
    .max(20000),
});
export type BundleInput = z.infer<typeof bundleSchema>;

/* ───── Hằng số khác ───── */

export const PASSWORD_MIN = 8;
export const DATE_PATTERN = ISO_DATE_RE;

export function defaultHabits(): Omit<Habit, "id">[] {
  return [
    { name: "Uống nước", icon: "drop", color: "#257de0", unit: "cốc", target: 8, step: 1, days: "1111111", sortOrder: 0, archived: false },
    { name: "Đi bộ", icon: "walk", color: "#00b894", unit: "phút", target: 30, step: 10, days: "1111111", sortOrder: 1, archived: false },
    { name: "Đọc sách", icon: "book", color: "#6a4ce2", unit: "phút", target: 15, step: 5, days: "1111111", sortOrder: 2, archived: false },
  ];
}
