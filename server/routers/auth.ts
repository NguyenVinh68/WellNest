import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { defaultHabits, PASSWORD_MIN } from "@shared/domain";
import { habits, users } from "../../drizzle/schema";
import { getDb } from "../db";
import { env } from "../env";
import { burnPasswordCheck, hashPassword, rateLimit, resetRateLimit, verifyPassword } from "../security";
import { clearSessionCookie, protectedProcedure, publicProcedure, router, setSessionCookie, signSession } from "../trpc";
import { isDupEntry } from "../util";

const email = z.string().trim().toLowerCase().email("Email không hợp lệ").max(255);
const password = z.string().min(PASSWORD_MIN, `Mật khẩu cần ít nhất ${PASSWORD_MIN} ký tự`).max(128);
const displayName = z.string().trim().min(1, "Hãy nhập tên hiển thị").max(80);

export const publicUser = (u: { id: number; email: string; displayName: string; role: "user" | "admin" }) => ({ id: u.id, email: u.email, displayName: u.displayName, role: u.role });

export const authRouter = router({
  me: publicProcedure.query(({ ctx }) => (ctx.user ? publicUser(ctx.user) : null)),

  /** Cho client biết có hiện nút đăng ký không (ALLOW_REGISTRATION). */
  config: publicProcedure.query(() => ({ allowRegistration: env.allowRegistration })),

  register: publicProcedure.input(z.object({ email, password, displayName })).mutation(async ({ ctx, input }) => {
    if (!env.allowRegistration) throw new TRPCError({ code: "FORBIDDEN", message: "Máy chủ này đang tạm đóng đăng ký" });
    rateLimit(`register:${ctx.req.ip ?? "?"}`, 10, 3_600_000);
    if (input.password.toLowerCase() === input.email) throw new TRPCError({ code: "BAD_REQUEST", message: "Mật khẩu không nên trùng với email" });
    const db = getDb();
    const passwordHash = await hashPassword(input.password);
    let id: number;
    try {
      [{ id }] = await db.insert(users).values({ email: input.email, passwordHash, displayName: input.displayName }).$returningId();
    } catch (e) {
      if (isDupEntry(e)) throw new TRPCError({ code: "CONFLICT", message: "Email này đã có tài khoản. Hãy đăng nhập." });
      throw e;
    }
    await db.insert(habits).values(defaultHabits().map(h => ({ ...h, userId: id, archivedAt: null })));
    const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    setSessionCookie(ctx, await signSession(user));
    return publicUser(user);
  }),

  login: publicProcedure.input(z.object({ email, password: z.string().min(1).max(128) })).mutation(async ({ ctx, input }) => {
    const key = `login:${ctx.req.ip ?? "?"}:${input.email}`;
    rateLimit(key, 8, 15 * 60_000, "Đăng nhập sai quá nhiều lần. Hãy thử lại sau 15 phút.");
    const db = getDb();
    const [user] = await db.select().from(users).where(eq(users.email, input.email)).limit(1);
    const ok = user ? await verifyPassword(input.password, user.passwordHash) : (await burnPasswordCheck(input.password), false);
    if (!user || !ok) throw new TRPCError({ code: "UNAUTHORIZED", message: "Email hoặc mật khẩu chưa đúng" });
    resetRateLimit(key);
    await db.update(users).set({ lastSignedIn: new Date() }).where(eq(users.id, user.id));
    setSessionCookie(ctx, await signSession(user));
    return publicUser(user);
  }),

  logout: publicProcedure.mutation(({ ctx }) => {
    clearSessionCookie(ctx);
    return { ok: true as const };
  }),

  updateProfile: protectedProcedure.input(z.object({ displayName })).mutation(async ({ ctx, input }) => {
    await getDb().update(users).set({ displayName: input.displayName }).where(eq(users.id, ctx.user.id));
    return publicUser({ ...ctx.user, displayName: input.displayName });
  }),

  changePassword: protectedProcedure.input(z.object({ current: z.string().min(1).max(128), next: password })).mutation(async ({ ctx, input }) => {
    rateLimit(`chpw:${ctx.user.id}`, 5, 15 * 60_000);
    if (!(await verifyPassword(input.current, ctx.user.passwordHash))) throw new TRPCError({ code: "UNAUTHORIZED", message: "Mật khẩu hiện tại chưa đúng" });
    const db = getDb();
    const passwordHash = await hashPassword(input.next);
    const tokenVersion = ctx.user.tokenVersion + 1;
    await db.update(users).set({ passwordHash, tokenVersion }).where(eq(users.id, ctx.user.id));
    // Mọi phiên khác bị đăng xuất; phiên hiện tại nhận token mới.
    setSessionCookie(ctx, await signSession({ id: ctx.user.id, tokenVersion }));
    return { ok: true as const };
  }),

  deleteAccount: protectedProcedure.input(z.object({ password: z.string().min(1).max(128) })).mutation(async ({ ctx, input }) => {
    rateLimit(`delacc:${ctx.user.id}`, 5, 15 * 60_000);
    if (!(await verifyPassword(input.password, ctx.user.passwordHash))) throw new TRPCError({ code: "UNAUTHORIZED", message: "Mật khẩu chưa đúng" });
    await getDb().delete(users).where(eq(users.id, ctx.user.id)); // FK ON DELETE CASCADE xóa sạch dữ liệu liên quan
    clearSessionCookie(ctx);
    return { ok: true as const };
  }),
});
