// Tạo (hoặc làm mới) tài khoản demo với ~75 ngày dữ liệu mẫu:  pnpm seed:demo
// Tùy chọn: SEED_EMAIL, SEED_PASSWORD (mặc định: demo@wellnest.local và một mật khẩu ngẫu nhiên được in ra).
import { eq } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { users } from "../drizzle/schema";
import { todayLocal } from "../shared/dates";
import { makeDemoBundle } from "../shared/demo";
import { bundleSchema } from "../shared/domain";
import { assertEnv } from "../server/env";
import { closeDb, getDb } from "../server/db";
import { runMigrations } from "../server/migrate";
import { importBundle } from "../server/routers/data";
import { hashPassword } from "../server/security";

assertEnv();
const email = (process.env.SEED_EMAIL ?? "demo@wellnest.local").toLowerCase();
const password = process.env.SEED_PASSWORD ?? randomBytes(9).toString("base64url");

try {
  await runMigrations();
  const db = getDb();
  let [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!u) {
    const [{ id }] = await db.insert(users).values({ email, passwordHash: await hashPassword(password), displayName: "Tài khoản demo" }).$returningId();
    [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    console.log(`✔ Đã tạo tài khoản ${email}\n  Mật khẩu: ${password}`);
  } else console.log(`• Tài khoản ${email} đã có – giữ nguyên mật khẩu, làm mới dữ liệu mẫu.`);
  const r = await importBundle(db, u.id, bundleSchema.parse(makeDemoBundle(todayLocal())), "replace");
  console.log(`✔ Dữ liệu mẫu: ${r.journal} nhật ký, ${r.sleep} đêm ngủ, ${r.habits} thói quen, ${r.habitLogs} lượt check-in`);
} finally {
  await closeDb();
}
