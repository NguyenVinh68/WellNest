// Chạy tay:  pnpm db:migrate
// Tách riêng khỏi migrate.ts: nếu để khối "chạy trực tiếp" trong migrate.ts thì esbuild gộp nó vào
// dist/server/index.js và migration sẽ chạy hai lần khi khởi động bản production.
import { assertEnv } from "./env";
import { closeDb } from "./db";
import { runMigrations } from "./migrate";

assertEnv();
runMigrations()
  .then(() => console.log("✔ Migration hoàn tất"))
  .catch(e => {
    console.error("✘ Migration lỗi:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
