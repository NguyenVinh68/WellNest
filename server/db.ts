import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "../drizzle/schema";
import { env } from "./env";

// Nhiều dịch vụ MySQL đóng kết nối rảnh sau vài phút. Ta đóng kết nối rảnh sớm
// hơn (idleTimeout) và thử lại MỘT lần với câu SELECT khi kết nối bị cắt, để
// request đầu tiên sau giờ yên tĩnh không lỗi. Câu ghi không bao giờ thử lại
// vì không biết nó đã được áp dụng hay chưa.
const IDLE_TIMEOUT_MS = 240_000;
const LOST = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);

const isRead = (q: unknown) => {
  const sql = typeof q === "string" ? q : (q as { sql?: unknown } | null)?.sql;
  return typeof sql === "string" && /^\s*(select|show)\b/i.test(sql);
};

let pool: mysql.Pool | null = null;
let db: ReturnType<typeof makeDb> | null = null;

function makeDb(p: mysql.Pool) {
  return drizzle(p, { schema, mode: "default" });
}

export function getPool(): mysql.Pool {
  if (!pool) {
    if (!env.databaseUrl) throw new Error("DATABASE_URL chưa được cấu hình");
    pool = mysql.createPool({
      uri: env.databaseUrl,
      connectionLimit: 10,
      maxIdle: 5,
      idleTimeout: IDLE_TIMEOUT_MS,
      charset: "utf8mb4",
      timezone: "Z",
      dateStrings: false,
    });
    // Ép phiên MySQL về UTC để khớp với `timezone: "Z"` phía Node, bất kể múi giờ máy chủ CSDL
    // (một số host để +07, +00, …). Nếu không, so sánh dạng `expiresAt > NOW()` sẽ lệch nhiều giờ.
    pool.on("connection", conn => {
      conn.query("SET time_zone = '+00:00'");
    });
    for (const method of ["query", "execute"] as const) {
      const run = pool[method].bind(pool) as (...a: unknown[]) => Promise<unknown>;
      Object.assign(pool, {
        [method]: async (...args: unknown[]) => {
          try {
            return await run(...args);
          } catch (e) {
            const code = (e as { code?: string } | null)?.code;
            if (!isRead(args[0]) || !code || !LOST.has(code)) throw e;
            return run(...args);
          }
        },
      });
    }
  }
  return pool;
}

export function getDb() {
  if (!db) db = makeDb(getPool());
  return db;
}
export type Db = ReturnType<typeof getDb>;

export async function closeDb() {
  const p = pool;
  pool = null;
  db = null;
  if (p) await p.end();
}
