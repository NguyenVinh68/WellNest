// Đóng gói WellNest theo Vercel Build Output API (https://vercel.com/docs/build-output-api):
//   .vercel/output/static            ← giao diện đã build (dist/public)
//   .vercel/output/functions/api/index.func ← toàn bộ server gộp thành một tệp + thư mục migration
// Tự đóng gói bằng esbuild vì server dùng alias "@shared/*" mà trình build hàm mặc định của Vercel không hiểu.
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, ".vercel/output");
const fn = path.join(out, "functions/api/index.func");

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(fn, { recursive: true });
fs.cpSync(path.join(root, "dist/public"), path.join(out, "static"), { recursive: true });
fs.cpSync(path.join(root, "drizzle/migrations"), path.join(fn, "drizzle/migrations"), { recursive: true });

await build({
  entryPoints: [path.join(root, "server/vercel.ts")],
  outfile: path.join(fn, "index.cjs"),
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  tsconfig: path.join(root, "tsconfig.json"),
  external: ["vite"], // chỉ dùng ở chế độ dev, không bao giờ chạy trên Vercel
  banner: { js: "process.env.NODE_ENV = process.env.NODE_ENV || 'production';" },
  logLevel: "warning",
});
// Hàm nhận thẳng request gốc (không thêm helper body của Vercel) để express.json() tự đọc luồng dữ liệu.
fs.writeFileSync(path.join(fn, ".vc-config.json"), JSON.stringify({ runtime: "nodejs22.x", handler: "index.cjs", launcherType: "Nodejs", shouldAddHelpers: false, maxDuration: 30 }, null, 2));

// Header giống securityHeaders() của server, áp cho cả tệp tĩnh do CDN phục vụ.
const security = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Strict-Transport-Security": "max-age=15552000; includeSubDomains",
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
};
const config = {
  version: 3,
  routes: [
    { src: "/(.*)", headers: security, continue: true },
    { src: "/assets/(.*)", headers: { "Cache-Control": "public, max-age=31536000, immutable" }, continue: true },
    // Liên kết chia sẻ chứa token trên URL: không cache, không lập chỉ mục, không rò referrer.
    { src: "/share/[A-Za-z0-9_-]{30,}/?", headers: { "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow, noarchive" }, continue: true },
    { handle: "filesystem" },
    { src: "/api/(.*)", dest: "/api/index" },
    { src: "/(.*)", dest: "/index.html" },
  ],
};
fs.writeFileSync(path.join(out, "config.json"), JSON.stringify(config, null, 2));
console.log("Đã tạo .vercel/output");
