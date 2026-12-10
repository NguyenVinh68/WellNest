import { TRPCError } from "@trpc/server";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { addDays } from "@shared/dates";
import { shares } from "../../drizzle/schema";
import { getDb } from "../db";
import { loadBundle } from "../mapping";
import { randomToken, rateLimit, sha256 } from "../security";
import { protectedProcedure, publicProcedure, router } from "../trpc";
import { assertPlausibleToday, toId } from "../util";
import { isIsoDateString } from "./_inputs";

const MAX_ACTIVE_SHARES = 20;
const TOKEN_RE = /^[A-Za-z0-9_-]{40,64}$/;

/** Ảnh chụp dữ liệu tại thời điểm chia sẻ – người xem không bao giờ chạm tới tài khoản gốc. */
export type ShareSnapshot = {
  version: 2;
  generatedAt: string;
  today: string;
  rangeDays: number;
  sleepGoalHours: number;
  includeJournalText: boolean;
  habits: { id: string; name: string; icon: string; color: string; unit: string; target: number; step: number; days: string }[];
  habitLogs: { habitId: string; date: string; count: number }[];
  journal: { date: string; kind: "note" | "checkin"; title: string; body: string; mood: string | null; tags: string[] }[];
  sleep: { date: string; bedtime: string; wakeTime: string; durationMin: number; quality: number }[];
};

export const shareRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    const rows = await getDb().select({ id: shares.id, label: shares.label, expiresAt: shares.expiresAt, revokedAt: shares.revokedAt, viewCount: shares.viewCount, lastViewedAt: shares.lastViewedAt, createdAt: shares.createdAt }).from(shares).where(eq(shares.userId, ctx.user.id)).orderBy(desc(shares.createdAt)).limit(50);
    const now = Date.now();
    return rows.map(r => ({ ...r, id: String(r.id), status: r.revokedAt ? ("revoked" as const) : r.expiresAt.getTime() <= now ? ("expired" as const) : ("active" as const) }));
  }),

  create: protectedProcedure
    .input(z.object({
      today: isIsoDateString,
      label: z.string().trim().min(1, "Hãy đặt tên cho liên kết").max(100),
      rangeDays: z.union([z.literal(7), z.literal(14), z.literal(30), z.literal(90)]),
      expiresInDays: z.union([z.literal(1), z.literal(7), z.literal(30)]),
      includeSleep: z.boolean(),
      includeMood: z.boolean(),
      includeHabits: z.boolean(),
      includeJournalText: z.boolean(),
    }))
    .mutation(async ({ ctx, input }) => {
      assertPlausibleToday(input.today);
      if (!input.includeSleep && !input.includeMood && !input.includeHabits && !input.includeJournalText) throw new TRPCError({ code: "BAD_REQUEST", message: "Hãy chọn ít nhất một loại dữ liệu để chia sẻ" });
      rateLimit(`share:${ctx.user.id}`, 20, 3_600_000);
      const db = getDb();
      const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(shares).where(and(eq(shares.userId, ctx.user.id), isNull(shares.revokedAt), gt(shares.expiresAt, new Date())));
      if (Number(n) >= MAX_ACTIVE_SHARES) throw new TRPCError({ code: "BAD_REQUEST", message: `Tối đa ${MAX_ACTIVE_SHARES} liên kết đang hoạt động. Hãy thu hồi bớt liên kết cũ.` });

      const from = addDays(input.today, -(input.rangeDays - 1));
      const bundle = await loadBundle(getDb(), ctx.user, { sinceDate: from });
      const inRange = <T extends { date: string }>(xs: T[]) => xs.filter(x => x.date <= input.today);
      const snapshot: ShareSnapshot = {
        version: 2, generatedAt: new Date().toISOString(), today: input.today, rangeDays: input.rangeDays,
        sleepGoalHours: bundle.settings.sleepGoalHours, includeJournalText: input.includeJournalText,
        habits: input.includeHabits ? bundle.habits.filter(h => !h.archived).map(h => ({ id: h.id, name: h.name, icon: h.icon, color: h.color, unit: h.unit, target: h.target, step: h.step, days: h.days })) : [],
        habitLogs: input.includeHabits ? inRange(bundle.habitLogs) : [],
        journal: input.includeMood || input.includeJournalText
          ? inRange(bundle.journal).map(e => ({ date: e.date, kind: e.kind, title: input.includeJournalText ? e.title : "", body: input.includeJournalText ? e.body : "", mood: input.includeMood ? e.mood : null, tags: input.includeJournalText ? e.tags : [] })).filter(e => e.mood || e.title || e.body)
          : [],
        sleep: input.includeSleep ? inRange(bundle.sleep).map(s => ({ date: s.date, bedtime: s.bedtime, wakeTime: s.wakeTime, durationMin: s.durationMin, quality: s.quality })) : [],
      };
      const token = randomToken(32);
      await db.insert(shares).values({ userId: ctx.user.id, tokenHash: sha256(token), label: input.label, snapshot: JSON.stringify(snapshot), expiresAt: new Date(Date.now() + input.expiresInDays * 86_400_000) });
      return { token }; // token gốc chỉ trả về đúng một lần
    }),

  revoke: protectedProcedure.input(z.object({ id: z.string() })).mutation(async ({ ctx, input }) => {
    await getDb().update(shares).set({ revokedAt: new Date() }).where(and(eq(shares.id, toId(input.id)), eq(shares.userId, ctx.user.id)));
    return { ok: true as const };
  }),

  /** Công khai. Dùng mutation (POST) để token không nằm trong URL của request API và không bị cache. */
  view: publicProcedure.input(z.object({ token: z.string().max(100) })).mutation(async ({ ctx, input }) => {
    rateLimit(`shareview:${ctx.req.ip ?? "?"}`, 60, 10 * 60_000);
    if (!TOKEN_RE.test(input.token)) return { available: false as const };
    const db = getDb();
    const [row] = await db.select().from(shares).where(eq(shares.tokenHash, sha256(input.token))).limit(1);
    if (!row || row.revokedAt || row.expiresAt.getTime() <= Date.now()) return { available: false as const };
    await db.update(shares).set({ viewCount: sql`${shares.viewCount} + 1`, lastViewedAt: new Date() }).where(eq(shares.id, row.id));
    return { available: true as const, label: row.label, expiresAt: row.expiresAt, snapshot: JSON.parse(row.snapshot) as ShareSnapshot };
  }),
});
