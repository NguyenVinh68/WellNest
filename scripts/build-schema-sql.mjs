// Gộp các migration của Drizzle thành MỘT tệp SQL để nhập thẳng bằng phpMyAdmin / mysql CLI:
//   pnpm db:sql   →   database/schema.sql
// Tệp cũng ghi sẵn bảng __drizzle_migrations, nên sau khi nhập bằng tay vẫn có thể bật AUTO_MIGRATE=true
// mà ứng dụng không chạy lại migration cũ.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const dir = path.join(root, "drizzle/migrations");
const journal = JSON.parse(fs.readFileSync(path.join(dir, "meta/_journal.json"), "utf8"));

let out = `-- WellNest – lược đồ CSDL (MySQL 8 / MariaDB 10.6+), sinh tự động bởi: pnpm db:sql
-- Cách dùng: tạo CSDL utf8mb4 rồi nhập tệp này.
--   CREATE DATABASE wellnest CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- Đừng sửa tay – hãy sửa drizzle/schema.ts rồi chạy: pnpm db:generate && pnpm db:sql

`;
const bookkeeping = [];
for (const e of journal.entries) {
  const sql = fs.readFileSync(path.join(dir, `${e.tag}.sql`), "utf8");
  out += `-- ── ${e.tag} ──\n` + sql.replaceAll("--> statement-breakpoint\n", "").trim() + "\n\n";
  bookkeeping.push({ hash: createHash("sha256").update(sql).digest("hex"), when: e.when });
}
out += `-- ── Ghi nhận các migration đã áp dụng (để ứng dụng không chạy lại) ──
CREATE TABLE IF NOT EXISTS \`__drizzle_migrations\` (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint);
${bookkeeping.map(b => `INSERT INTO \`__drizzle_migrations\` (hash, created_at) VALUES ('${b.hash}', ${b.when});`).join("\n")}
`;
fs.mkdirSync(path.join(root, "database"), { recursive: true });
fs.writeFileSync(path.join(root, "database/schema.sql"), out);
console.log(`✔ database/schema.sql (${journal.entries.length} migration, ${out.length} byte)`);
