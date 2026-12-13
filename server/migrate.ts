import { migrate } from "drizzle-orm/mysql2/migrator";
import path from "node:path";
import { getDb, getPool } from "./db";

const LOCK = "wellnest:migrate";

/**
 * Chạy migration một lần duy nhất ngay cả khi nhiều instance khởi động cùng lúc
 * (docker compose scale, rolling deploy…). DDL của MySQL/MariaDB không nằm trong giao dịch
 * nên nếu hai tiến trình cùng chạy, một bên sẽ vấp "table already exists" và để lại schema dở dang.
 * GET_LOCK là khóa tư vấn gắn với một kết nối, tự nhả khi kết nối đứt.
 */
export async function runMigrations() {
  // MIGRATIONS_DIR: bản đóng gói cho Vercel đặt thư mục migration cạnh hàm, không theo cwd.
  const folder = process.env.MIGRATIONS_DIR || path.resolve(process.cwd(), "drizzle/migrations");
  const conn = await getPool().getConnection();
  try {
    const [rows] = await conn.query("SELECT GET_LOCK(?, 60) AS got", [LOCK]);
    if (Number((rows as { got: number | string | null }[])[0]?.got) !== 1) throw new Error("Không lấy được khóa migration sau 60 giây – có tiến trình khác đang migrate?");
    try {
      await migrate(getDb(), { migrationsFolder: folder });
    } finally {
      await conn.query("SELECT RELEASE_LOCK(?)", [LOCK]).catch(() => undefined);
    }
  } finally {
    conn.release();
  }
}
