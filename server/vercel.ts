/**
 * Điểm vào cho Vercel Function: một hàm duy nhất phục vụ mọi đường dẫn /api/*.
 * Khởi tạo (kiểm tra biến môi trường, migration, dựng Express) chạy một lần mỗi lần hàm "lạnh"
 * và được dùng lại cho các request sau trên cùng instance.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import type { Express } from "express";

process.env.TRUST_PROXY ??= "true"; // Vercel luôn đứng sau proxy: cần để đọc đúng IP và nhận diện HTTPS (cookie Secure).
process.env.MIGRATIONS_DIR ??= path.join(__dirname, "drizzle/migrations");

let ready: Promise<Express> | null = null;

async function init(): Promise<Express> {
  const [{ assertEnv, env }, { runMigrations }, { createApp }] = await Promise.all([import("./env"), import("./migrate"), import("./app")]);
  assertEnv();
  if (env.autoMigrate) await runMigrations();
  return createApp({ serveClient: false });
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    ready ??= init();
    const app = await ready;
    app(req as never, res as never);
  } catch (e) {
    ready = null; // lần sau thử khởi tạo lại (ví dụ CSDL vừa tạm mất kết nối)
    // Drizzle bọc lỗi MySQL trong `cause`: in cả mã và thông điệp gốc (không chứa chuỗi kết nối) để chẩn đoán được.
    const cause = (e as { cause?: { code?: string; errno?: number; sqlMessage?: string; message?: string } } | null)?.cause;
    console.error(e instanceof Error ? e.message : e, cause ? `\nNguyên nhân: ${cause.code ?? ""} ${cause.errno ?? ""} ${cause.sqlMessage ?? cause.message ?? ""}` : "");
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ error: { message: "Máy chủ chưa sẵn sàng. Hãy thử lại sau ít phút." } }));
  }
}
