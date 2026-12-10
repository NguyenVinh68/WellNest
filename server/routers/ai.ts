import { TRPCError } from "@trpc/server";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { addDays } from "@shared/dates";
import { buildDigest, hasAnyData } from "@shared/insights";
import { reflections } from "../../drizzle/schema";
import { aiConfigured, generateReflection } from "../ai";
import { getDb } from "../db";
import { env } from "../env";
import { loadBundle } from "../mapping";
import { rateLimit } from "../security";
import { protectedProcedure, router } from "../trpc";
import { assertPlausibleToday } from "../util";
import { isIsoDateString } from "./_inputs";

async function usedLast24h(userId: number) {
  const since = new Date(Date.now() - 86_400_000);
  const [{ n }] = await getDb().select({ n: sql<number>`count(*)` }).from(reflections).where(and(eq(reflections.userId, userId), eq(reflections.source, "ai"), gt(reflections.createdAt, since)));
  return Number(n);
}

export const aiRouter = router({
  status: protectedProcedure.query(async ({ ctx }) => {
    const used = await usedLast24h(ctx.user.id);
    return { configured: aiConfigured(), dailyLimit: env.aiDailyLimit, remaining: Math.max(0, env.aiDailyLimit - used) };
  }),

  history: protectedProcedure.query(async ({ ctx }) => {
    const rows = await getDb().select().from(reflections).where(and(eq(reflections.userId, ctx.user.id), eq(reflections.source, "ai"))).orderBy(desc(reflections.createdAt)).limit(10);
    return rows.map(r => ({ id: String(r.id), rangeStart: r.rangeStart, rangeEnd: r.rangeEnd, content: r.content, createdAt: r.createdAt }));
  }),

  reflect: protectedProcedure.input(z.object({ today: isIsoDateString, days: z.union([z.literal(7), z.literal(30)]) })).mutation(async ({ ctx, input }) => {
    if (!aiConfigured()) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Máy chủ này chưa bật tính năng AI" });
    assertPlausibleToday(input.today);
    rateLimit(`ai:${ctx.user.id}`, 6, 60_000);
    const used = await usedLast24h(ctx.user.id);
    if (used >= env.aiDailyLimit) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Bạn đã dùng hết ${env.aiDailyLimit} lượt AI trong 24 giờ qua` });

    const db = getDb();
    const from = addDays(input.today, -(input.days - 1));
    const bundle = await loadBundle(db, ctx.user, { sinceDate: addDays(from, -35) });
    const digest = buildDigest(bundle, input.today, input.days);
    if (!hasAnyData(digest)) throw new TRPCError({ code: "BAD_REQUEST", message: "Chưa có dữ liệu trong giai đoạn này. Hãy ghi vài dòng trước nhé." });

    const content = await generateReflection(digest, bundle.journal);
    const [{ id }] = await db.insert(reflections).values({ userId: ctx.user.id, rangeStart: from, rangeEnd: input.today, source: "ai", content }).$returningId();
    return { id: String(id), content, createdAt: new Date(), remaining: Math.max(0, env.aiDailyLimit - used - 1) };
  }),
});
