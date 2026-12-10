import { afterAll, describe, expect, it } from "vitest";
import { closeDb, getPool } from "../server/db";
import { runMigrations } from "../server/migrate";

describe("migration", () => {
  afterAll(() => closeDb());

  it("hai tiến trình khởi động cùng lúc trên CSDL trống đều thành công và schema đầy đủ", async () => {
    const pool = getPool();
    await pool.query("SET FOREIGN_KEY_CHECKS = 0");
    const [tables] = await pool.query("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE()");
    for (const { t } of tables as { t: string }[]) await pool.query(`DROP TABLE IF EXISTS \`${t}\``);
    await pool.query("SET FOREIGN_KEY_CHECKS = 1");

    // Hồi quy: bản build từng chạy migration hai lần song song và vấp "table already exists".
    await expect(Promise.all([runMigrations(), runMigrations(), runMigrations()])).resolves.toBeDefined();

    const [after] = await pool.query("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE() ORDER BY 1");
    expect((after as { t: string }[]).map(r => r.t)).toEqual(expect.arrayContaining(["users", "habits", "habit_logs", "journal_entries", "sleep_logs", "shares", "reflections"]));
    // Chạy lại lần nữa là no-op
    await expect(runMigrations()).resolves.toBeUndefined();
  });
});
