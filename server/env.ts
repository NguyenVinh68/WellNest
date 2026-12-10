import "dotenv/config";

const bool = (v: string | undefined, fallback: boolean) => (v == null || v === "" ? fallback : /^(1|true|yes|on)$/i.test(v));

/** Đọc biến môi trường lúc dùng (không cache) để test đổi được giá trị. */
export const env = {
  get nodeEnv() { return process.env.NODE_ENV ?? "development"; },
  get isProduction() { return process.env.NODE_ENV === "production"; },
  get port() { return Number(process.env.PORT || 3000); },
  get databaseUrl() { return process.env.DATABASE_URL ?? ""; },
  get sessionSecret() { return process.env.SESSION_SECRET ?? ""; },
  get autoMigrate() { return bool(process.env.AUTO_MIGRATE, true); },
  get allowRegistration() { return bool(process.env.ALLOW_REGISTRATION, true); },
  get trustProxy() { return bool(process.env.TRUST_PROXY, false); },
  get anthropicApiKey() { return process.env.ANTHROPIC_API_KEY ?? ""; },
  get anthropicModel() { return process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5"; },
  get anthropicApiUrl() { return (process.env.ANTHROPIC_API_URL || "https://api.anthropic.com").replace(/\/$/, ""); },
  get aiDailyLimit() { return Number(process.env.AI_DAILY_LIMIT || 5); },
  /** Danh sách origin được phép gọi API ghi (ngoài chính host), phân tách bằng dấu phẩy. */
  get allowedOrigins() { return (process.env.ALLOWED_ORIGINS ?? "").split(",").map(s => s.trim()).filter(Boolean); },
};

/** Dừng sớm, nói rõ thiếu gì, thay vì để lỗi khó hiểu lúc chạy. */
export function assertEnv() {
  const problems: string[] = [];
  if (!env.databaseUrl) problems.push("Thiếu DATABASE_URL (ví dụ mysql://user:pass@127.0.0.1:3306/wellnest)");
  if (env.sessionSecret.length < 32) problems.push("SESSION_SECRET phải dài ít nhất 32 ký tự (tạo bằng: openssl rand -base64 48)");
  if (problems.length) throw new Error("Cấu hình chưa hợp lệ:\n - " + problems.join("\n - "));
}
