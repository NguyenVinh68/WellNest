import { TRPCError } from "@trpc/server";
import { and, eq, isNull, max } from "drizzle-orm";
import { z } from "zod";
import { sleepDurationMin } from "@shared/dates";
import { habitCountInput, habitInput, journalInput, settingsSchema, sleepInput, isIsoDateString } from "./_inputs";
import { habitLogs, habits, journalEntries, sleepLogs, users } from "../../drizzle/schema";
import { getDb } from "../db";
import { toHabit, toJournal, toSleep } from "../mapping";
import { protectedProcedure, router } from "../trpc";
import { toId } from "../util";

const MAX_ACTIVE_HABITS = 30;

export const journalRouter = router({
  save: protectedProcedure.input(journalInput).mutation(async ({ ctx, input }) => {
    const db = getDb();
    const uid = ctx.user.id;
    const values = { date: input.date, kind: input.kind, title: input.title, body: input.body, mood: input.mood, energy: input.energy, stress: input.stress, tags: JSON.stringify(input.tags) };
    let id: number | null = null;
    if (input.id) {
      id = toId(input.id);
      const [own] = await db.select({ id: journalEntries.id }).from(journalEntries).where(and(eq(journalEntries.id, id), eq(journalEntries.userId, uid))).limit(1);
      if (!own) throw new TRPCError({ code: "NOT_FOUND", message: "Không tìm thấy mục nhật ký" });
    } else if (input.kind === "checkin") {
      // Mỗi ngày chỉ một check-in nhanh: bấm lại sẽ cập nhật thay vì tạo thêm.
      const [existing] = await db.select({ id: journalEntries.id }).from(journalEntries).where(and(eq(journalEntries.userId, uid), eq(journalEntries.date, input.date), eq(journalEntries.kind, "checkin"))).limit(1);
      id = existing?.id ?? null;
    }
    if (id) await db.update(journalEntries).set(values).where(and(eq(journalEntries.id, id), eq(journalEntries.userId, uid)));
    else [{ id }] = await db.insert(journalEntries).values({ ...values, userId: uid }).$returningId();
    const [row] = await db.select().from(journalEntries).where(eq(journalEntries.id, id!)).limit(1);
    return toJournal(row);
  }),
  remove: protectedProcedure.input(z.object({ id: z.string() })).mutation(async ({ ctx, input }) => {
    await getDb().delete(journalEntries).where(and(eq(journalEntries.id, toId(input.id)), eq(journalEntries.userId, ctx.user.id)));
    return { ok: true as const };
  }),
});

export const sleepRouter = router({
  save: protectedProcedure.input(sleepInput).mutation(async ({ ctx, input }) => {
    if (input.bedtime === input.wakeTime) throw new TRPCError({ code: "BAD_REQUEST", message: "Giờ đi ngủ và giờ thức dậy không được trùng nhau" });
    const durationMin = sleepDurationMin(input.bedtime, input.wakeTime);
    if (durationMin > 16 * 60) throw new TRPCError({ code: "BAD_REQUEST", message: "Thời lượng ngủ vượt quá 16 giờ – hãy kiểm tra lại giờ nhập" });
    const db = getDb();
    const v = { bedtime: input.bedtime, wakeTime: input.wakeTime, durationMin, quality: input.quality, note: input.note };
    await db.insert(sleepLogs).values({ ...v, userId: ctx.user.id, date: input.date }).onDuplicateKeyUpdate({ set: v });
    const [row] = await db.select().from(sleepLogs).where(and(eq(sleepLogs.userId, ctx.user.id), eq(sleepLogs.date, input.date))).limit(1);
    return toSleep(row);
  }),
  remove: protectedProcedure.input(z.object({ date: isIsoDateString })).mutation(async ({ ctx, input }) => {
    await getDb().delete(sleepLogs).where(and(eq(sleepLogs.userId, ctx.user.id), eq(sleepLogs.date, input.date)));
    return { ok: true as const };
  }),
});

export const habitsRouter = router({
  save: protectedProcedure.input(habitInput).mutation(async ({ ctx, input }) => {
    const db = getDb();
    const uid = ctx.user.id;
    const { id: rawId, ...v } = input;
    let id: number;
    if (rawId) {
      id = toId(rawId);
      const [own] = await db.select({ id: habits.id }).from(habits).where(and(eq(habits.id, id), eq(habits.userId, uid))).limit(1);
      if (!own) throw new TRPCError({ code: "NOT_FOUND", message: "Không tìm thấy thói quen" });
      await db.update(habits).set(v).where(and(eq(habits.id, id), eq(habits.userId, uid)));
    } else {
      const rows = await db.select({ n: max(habits.sortOrder) }).from(habits).where(eq(habits.userId, uid));
      // Chỉ đếm thói quen đang hoạt động: thông báo lỗi khuyên "lưu trữ bớt", nên thói quen đã lưu trữ không được tính.
      const active = await db.select({ id: habits.id }).from(habits).where(and(eq(habits.userId, uid), isNull(habits.archivedAt)));
      if (active.length >= MAX_ACTIVE_HABITS) throw new TRPCError({ code: "BAD_REQUEST", message: `Tối đa ${MAX_ACTIVE_HABITS} thói quen. Hãy lưu trữ bớt thói quen cũ.` });
      [{ id }] = await db.insert(habits).values({ ...v, userId: uid, sortOrder: (rows[0]?.n ?? -1) + 1 }).$returningId();
    }
    const [row] = await db.select().from(habits).where(eq(habits.id, id)).limit(1);
    return toHabit(row);
  }),
  archive: protectedProcedure.input(z.object({ id: z.string(), archived: z.boolean() })).mutation(async ({ ctx, input }) => {
    await getDb().update(habits).set({ archivedAt: input.archived ? new Date() : null }).where(and(eq(habits.id, toId(input.id)), eq(habits.userId, ctx.user.id)));
    return { ok: true as const };
  }),
  remove: protectedProcedure.input(z.object({ id: z.string() })).mutation(async ({ ctx, input }) => {
    await getDb().delete(habits).where(and(eq(habits.id, toId(input.id)), eq(habits.userId, ctx.user.id)));
    return { ok: true as const };
  }),
  setCount: protectedProcedure.input(habitCountInput).mutation(async ({ ctx, input }) => {
    const db = getDb();
    const habitId = toId(input.habitId);
    const [own] = await db.select({ id: habits.id }).from(habits).where(and(eq(habits.id, habitId), eq(habits.userId, ctx.user.id))).limit(1);
    if (!own) throw new TRPCError({ code: "NOT_FOUND", message: "Không tìm thấy thói quen" });
    if (input.count === 0) await db.delete(habitLogs).where(and(eq(habitLogs.habitId, habitId), eq(habitLogs.date, input.date)));
    else await db.insert(habitLogs).values({ userId: ctx.user.id, habitId, date: input.date, count: input.count }).onDuplicateKeyUpdate({ set: { count: input.count } });
    return { habitId: input.habitId, date: input.date, count: input.count };
  }),
});

export const settingsRouter = router({
  save: protectedProcedure.input(settingsSchema).mutation(async ({ ctx, input }) => {
    await getDb().update(users).set({ settings: JSON.stringify(input) }).where(eq(users.id, ctx.user.id));
    return input;
  }),
});
