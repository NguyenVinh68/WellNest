import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { sleepDurationMin } from "@shared/dates";
import { bundleSchema, settingsSchema, type BundleInput } from "@shared/domain";
import { habitLogs, habits, journalEntries, sleepLogs, users } from "../../drizzle/schema";
import { getDb, type Db } from "../db";
import { loadBundle, parseSettings } from "../mapping";
import { rateLimit } from "../security";
import { protectedProcedure, router } from "../trpc";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
const CHUNK = 500;
const chunks = <T,>(xs: T[], n = CHUNK) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

export type ImportResult = { habits: number; habitLogs: number; journal: number; sleep: number };

/**
 * Nhập dữ liệu từ tệp sao lưu hoặc từ thiết bị khách.
 *  - merge:   giữ dữ liệu hiện có; thói quen khớp theo tên; nhật ký trùng (ngày+tiêu đề+nội dung) bị bỏ qua;
 *             giấc ngủ của ngày đã có thì giữ bản cũ; số lần check-in lấy giá trị lớn hơn.
 *  - replace: xóa toàn bộ dữ liệu cũ rồi nhập.
 */
export async function importBundle(db: Db, userId: number, input: BundleInput, mode: "merge" | "replace"): Promise<ImportResult> {
  return db.transaction(async (tx: Tx) => {
    const result: ImportResult = { habits: 0, habitLogs: 0, journal: 0, sleep: 0 };
    if (mode === "replace") {
      await tx.delete(habits).where(eq(habits.userId, userId));
      await tx.delete(journalEntries).where(eq(journalEntries.userId, userId));
      await tx.delete(sleepLogs).where(eq(sleepLogs.userId, userId));
    }

    // Thói quen: khớp theo tên (không phân biệt hoa thường)
    const existing = await tx.select().from(habits).where(eq(habits.userId, userId));
    const byName = new Map(existing.map(h => [h.name.trim().toLowerCase(), h.id]));
    const idMap = new Map<string, number>();
    let order = existing.reduce((m, h) => Math.max(m, h.sortOrder), -1) + 1;
    for (const h of input.habits) {
      const key = h.name.trim().toLowerCase();
      let id = byName.get(key);
      if (!id) {
        [{ id }] = await tx.insert(habits).values({ userId, name: h.name, icon: h.icon, color: h.color, unit: h.unit, target: h.target, step: h.step, days: h.days, sortOrder: order++, archivedAt: h.archived ? new Date() : null }).$returningId();
        byName.set(key, id);
        result.habits++;
      }
      idMap.set(h.id, id);
    }

    const logRows = input.habitLogs.flatMap(l => (idMap.has(l.habitId) && l.count > 0 ? [{ userId, habitId: idMap.get(l.habitId)!, date: l.date, count: l.count }] : []));
    for (const part of chunks(logRows)) {
      await tx.insert(habitLogs).values(part).onDuplicateKeyUpdate({ set: { count: sql`GREATEST(${habitLogs.count}, VALUES(${habitLogs.count}))` } });
    }
    result.habitLogs = logRows.length;

    // Nhật ký: bỏ mục trùng
    const seen = new Set<string>();
    if (mode === "merge" && input.journal.length) {
      const dates = [...new Set(input.journal.map(e => e.date))];
      for (const part of chunks(dates, 200)) {
        const rows = await tx.select({ date: journalEntries.date, title: journalEntries.title, body: journalEntries.body, kind: journalEntries.kind }).from(journalEntries).where(and(eq(journalEntries.userId, userId), inArray(journalEntries.date, part)));
        for (const r of rows) seen.add(`${r.date}|${r.kind}|${r.title}|${r.body}`);
      }
    }
    const journalRows = input.journal.filter(e => {
      const k = `${e.date}|${e.kind}|${e.title.trim()}|${e.body}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).map(e => ({ userId, date: e.date, kind: e.kind, title: e.title.trim(), body: e.body, mood: e.mood, energy: e.energy, stress: e.stress, tags: JSON.stringify([...new Set(e.tags.map(t => t.trim().replace(/^#/, "").toLowerCase()).filter(Boolean))].slice(0, 8)) }));
    for (const part of chunks(journalRows)) await tx.insert(journalEntries).values(part);
    result.journal = journalRows.length;

    const sleepRows = input.sleep.flatMap(s => {
      const d = s.bedtime === s.wakeTime ? 0 : sleepDurationMin(s.bedtime, s.wakeTime);
      return d > 0 && d <= 16 * 60 ? [{ userId, date: s.date, bedtime: s.bedtime, wakeTime: s.wakeTime, durationMin: d, quality: s.quality, note: s.note }] : [];
    });
    for (const part of chunks(sleepRows)) {
      await tx.insert(sleepLogs).values(part).onDuplicateKeyUpdate(mode === "replace" ? { set: { bedtime: sql`VALUES(${sleepLogs.bedtime})`, wakeTime: sql`VALUES(${sleepLogs.wakeTime})`, durationMin: sql`VALUES(${sleepLogs.durationMin})`, quality: sql`VALUES(${sleepLogs.quality})`, note: sql`VALUES(${sleepLogs.note})` } } : { set: { id: sql`${sleepLogs.id}` } });
    }
    result.sleep = sleepRows.length;

    if (input.settings) {
      const [u] = await tx.select({ settings: users.settings }).from(users).where(eq(users.id, userId)).limit(1);
      if (mode === "replace" || !u?.settings) await tx.update(users).set({ settings: JSON.stringify(settingsSchema.parse(input.settings)) }).where(eq(users.id, userId));
    }
    return result;
  });
}

export const dataRouter = router({
  /** Toàn bộ dữ liệu của người dùng (dùng luôn cho xuất/sao lưu). */
  all: protectedProcedure.query(({ ctx }) => loadBundle(getDb(), ctx.user)),

  import: protectedProcedure.input(z.object({ bundle: bundleSchema, mode: z.enum(["merge", "replace"]) })).mutation(({ ctx, input }) => {
    rateLimit(`import:${ctx.user.id}`, 10, 3_600_000);
    return importBundle(getDb(), ctx.user.id, input.bundle, input.mode);
  }),

  /** Xóa mọi dữ liệu ghi chép nhưng giữ tài khoản. */
  wipe: protectedProcedure.input(z.object({ confirm: z.literal("XOA") })).mutation(async ({ ctx }) => {
    const db = getDb();
    await db.transaction(async tx => {
      await tx.delete(habits).where(eq(habits.userId, ctx.user.id));
      await tx.delete(journalEntries).where(eq(journalEntries.userId, ctx.user.id));
      await tx.delete(sleepLogs).where(eq(sleepLogs.userId, ctx.user.id));
    });
    return { ok: true as const, settings: parseSettings(ctx.user.settings) };
  }),
});
