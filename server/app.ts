import { createExpressMiddleware } from "@trpc/server/adapters/express";
import express, { type Express } from "express";
import fs from "node:fs";
import path from "node:path";
import { getPool } from "./db";
import { env } from "./env";
import { appRouter } from "./routers";
import { originGuard, securityHeaders } from "./security";
import { createContext } from "./trpc";

/** serveClient=false: chỉ phục vụ /api (trên Vercel, giao diện tĩnh do CDN phục vụ). */
export async function createApp({ serveClient = true }: { serveClient?: boolean } = {}): Promise<Express> {
  const app = express();
  app.disable("x-powered-by");
  if (env.trustProxy) app.set("trust proxy", 1);
  app.use(securityHeaders);
  // 8 MB: đủ cho tệp sao lưu vài năm dữ liệu; bản gốc để 50 MB là quá rộng cho API công khai.
  app.use(express.json({ limit: "8mb" }));

  app.get("/api/health", async (_req, res) => {
    try {
      await getPool().query("SELECT 1");
      res.json({ ok: true });
    } catch {
      res.status(503).json({ ok: false });
    }
  });

  app.use("/api/trpc", originGuard, createExpressMiddleware({ router: appRouter, createContext }));
  app.use("/api", (_req, res) => res.status(404).json({ error: { message: "Không tìm thấy" } }));

  if (!serveClient) {
    // Không phục vụ giao diện ở đây.
  } else if (env.isProduction) {
    const dist = path.resolve(process.cwd(), "dist/public");
    if (!fs.existsSync(path.join(dist, "index.html"))) throw new Error(`Chưa build giao diện: không thấy ${dist}/index.html. Hãy chạy "pnpm build".`);
    app.use("/assets", express.static(path.join(dist, "assets"), { immutable: true, maxAge: "1y", index: false }));
    app.use(express.static(dist, { index: false, maxAge: "1h" }));
    app.get("*", (_req, res) => {
      // Đừng ghi đè: securityHeaders đã đặt "no-store, private" cho đường dẫn /share/<token>.
      if (!res.hasHeader("Cache-Control")) res.setHeader("Cache-Control", "no-cache");
      res.sendFile(path.join(dist, "index.html"));
    });
  } else {
    const { createServer } = await import("vite");
    const vite = await createServer({ configFile: path.resolve(process.cwd(), "vite.config.ts"), server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  }
  return app;
}
