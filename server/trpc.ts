import { initTRPC, TRPCError } from "@trpc/server";
import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { eq } from "drizzle-orm";
import { jwtVerify, SignJWT } from "jose";
import superjson from "superjson";
import { ZodError } from "zod";
import { users, type UserRow } from "../drizzle/schema";
import { getDb } from "./db";
import { env } from "./env";

export const SESSION_COOKIE = "wn_session";
const SESSION_DAYS = 30;

export type Ctx = {
  req: Pick<CreateExpressContextOptions["req"], "headers" | "ip" | "secure">;
  res: Pick<CreateExpressContextOptions["res"], "cookie" | "clearCookie" | "setHeader">;
  user: UserRow | null;
};

const secretKey = () => new TextEncoder().encode(env.sessionSecret);

export async function signSession(user: Pick<UserRow, "id" | "tokenVersion">): Promise<string> {
  return new SignJWT({ tv: user.tokenVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
}

export function setSessionCookie(ctx: Pick<Ctx, "req" | "res">, token: string) {
  ctx.res.cookie(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: env.isProduction && ctx.req.secure, path: "/", maxAge: SESSION_DAYS * 86_400_000 });
}
export const clearSessionCookie = (ctx: Pick<Ctx, "req" | "res">) =>
  ctx.res.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: "lax", secure: env.isProduction && ctx.req.secure, path: "/" });

function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

export async function createContext({ req, res }: CreateExpressContextOptions): Promise<Ctx> {
  let user: UserRow | null = null;
  const token = readCookie(req.headers.cookie, SESSION_COOKIE);
  if (token) {
    try {
      const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
      const id = Number(payload.sub);
      if (Number.isInteger(id)) {
        const [row] = await getDb().select().from(users).where(eq(users.id, id)).limit(1);
        if (row && row.tokenVersion === payload.tv) user = row;
      }
    } catch {
      user = null; // token hết hạn / sai chữ ký → coi như chưa đăng nhập
    }
  }
  return { req, res, user };
}

const t = initTRPC.context<Ctx>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    // Không để lộ stack/chi tiết nội bộ ra trình duyệt trong production.
    const internal = error.code === "INTERNAL_SERVER_ERROR";
    const zodError = error.cause instanceof ZodError ? error.cause : null;
    // Lỗi kiểm tra đầu vào: trả đúng câu thông báo đầu tiên (tiếng Việt) thay vì chuỗi JSON của zod.
    const message = zodError ? (zodError.issues[0]?.message ?? "Dữ liệu chưa hợp lệ") : internal && env.isProduction ? "Máy chủ gặp lỗi. Hãy thử lại sau." : shape.message;
    return { ...shape, message, data: { ...shape.data, stack: undefined } };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;
export const createCallerFactory = t.createCallerFactory;
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Bạn cần đăng nhập" });
  return next({ ctx: { ...ctx, user: ctx.user } });
});
