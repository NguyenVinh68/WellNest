import "dotenv/config";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./drizzle/schema.ts",
  out: "./drizzle/migrations",
  dialect: "mysql",
  dbCredentials: { url: process.env.DATABASE_URL ?? "mysql://wellnest:wellnest_dev@127.0.0.1:3306/wellnest" },
});
