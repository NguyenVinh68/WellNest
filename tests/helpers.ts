import { sql } from "drizzle-orm";
import { closeDb, getDb } from "../server/db";
import { runMigrations } from "../server/migrate";
import { resetRateLimit } from "../server/security";
import { appRouter } from "../server/routers";
import { createCallerFactory, createContext } from "../server/trpc";

const createCaller = createCallerFactory(appRouter);

export async function setupDb() {
  await runMigrations();
}
export async function resetDb() {
  const db = getDb();
  await db.execute(sql`SET FOREIGN_KEY_CHECKS = 0`);
  for (const t of ["habit_logs", "journal_entries", "sleep_logs", "shares", "reflections", "habits", "users"]) await db.execute(sql.raw(`TRUNCATE TABLE ${t}`));
  await db.execute(sql`SET FOREIGN_KEY_CHECKS = 1`);
  resetRateLimit();
}
export const teardownDb = () => closeDb();

/** Giả lập một trình duyệt: giữ cookie phiên và đi qua đúng createContext (kiểm tra JWT thật). */
export function client(ip = "10.0.0.1") {
  const cookies: Record<string, string> = {};
  const res = { cookie: (n: string, v: string) => { cookies[n] = v; }, clearCookie: (n: string) => { delete cookies[n]; }, setHeader: () => {} };
  const ctx = async () => {
    const header = Object.entries(cookies).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; ");
    return createContext({ req: { headers: { cookie: header }, ip, secure: false }, res } as never);
  };
  type Caller = ReturnType<typeof createCaller>;
  const wrap = <K extends keyof Caller>(key: K): Caller[K] =>
    new Proxy({}, {
      get: (_t, proc: string) => async (input?: unknown) => ((createCaller(await ctx()) as never as Record<string, Record<string, (i?: unknown) => unknown>>)[key as string][proc](input)),
    }) as Caller[K];
  return {
    cookies,
    auth: wrap("auth"), data: wrap("data"), journal: wrap("journal"), sleep: wrap("sleep"), habits: wrap("habits"),
    settings: wrap("settings"), share: wrap("share"), ai: wrap("ai"),
  };
}
