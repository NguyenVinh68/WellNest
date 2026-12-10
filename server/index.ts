import { assertEnv, env } from "./env";
import { createApp } from "./app";
import { closeDb } from "./db";
import { runMigrations } from "./migrate";

async function main() {
  assertEnv();
  if (env.autoMigrate) await runMigrations();
  const app = await createApp();
  const server = app.listen(env.port, () => console.log(`WellNest chạy tại http://localhost:${env.port} (${env.nodeEnv})`));

  const stop = (sig: string) => {
    console.log(`${sig}: đang tắt…`);
    server.close(() => closeDb().finally(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGTERM", () => stop("SIGTERM"));
  process.on("SIGINT", () => stop("SIGINT"));
}

main().catch(e => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
