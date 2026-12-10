import { TRPCError } from "@trpc/server";
import type { NextFunction, Request, Response } from "express";
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { env } from "./env";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, keylen: number, opts: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>;

/* ───── Mật khẩu: scrypt (có sẵn trong Node, không cần thư viện native) ───── */

const N = 16384, R = 8, P = 1, KEYLEN = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, KEYLEN, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, saltB64, hashB64] = stored.split("$");
  if (alg !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(password, Buffer.from(saltB64, "base64"), expected.length, { N: Number(n), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024 });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Hash giả để thời gian phản hồi của "email không tồn tại" gần bằng "sai mật khẩu". */
let dummyHash: Promise<string> | null = null;
export const burnPasswordCheck = async (password: string) => {
  dummyHash ??= hashPassword("dummy-password-for-timing");
  await verifyPassword(password, await dummyHash);
};

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

/* ───── Giới hạn tần suất (trong bộ nhớ, đủ cho một tiến trình) ───── */

const buckets = new Map<string, number[]>();

/** Ném 429 nếu `key` đã vượt `max` lần trong `windowMs`. */
export function rateLimit(key: string, max: number, windowMs: number, message = "Bạn thao tác quá nhanh. Hãy thử lại sau ít phút.") {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter(t => now - t < windowMs);
  if (hits.length >= max) {
    buckets.set(key, hits);
    throw new TRPCError({ code: "TOO_MANY_REQUESTS", message });
  }
  hits.push(now);
  buckets.set(key, hits);
}
export function resetRateLimit(prefix?: string) {
  for (const k of [...buckets.keys()]) if (!prefix || k.startsWith(prefix)) buckets.delete(k);
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of buckets) if (v.every(t => now - t > 3_600_000)) buckets.delete(k);
}, 600_000).unref();

/* ───── Header bảo mật & kiểm tra Origin ───── */

export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  if (env.isProduction) {
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    );
    if (req.secure) res.setHeader("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
  }
  // Liên kết chia sẻ chứa token trên URL: không cache, không lập chỉ mục, không rò referrer.
  if (/^\/share\/[A-Za-z0-9_-]{30,}\/?$/.test(req.path)) {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  }
  next();
}

/**
 * Lớp phòng thủ thứ hai chống CSRF (lớp thứ nhất là cookie SameSite=Lax):
 * yêu cầu ghi mà có header Origin thì Origin phải trùng host hoặc nằm trong ALLOWED_ORIGINS.
 */
export function originGuard(req: Request, res: Response, next: NextFunction) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return next();
  const origin = req.get("origin");
  if (!origin) return next();
  try {
    const host = new URL(origin).host;
    if (host === req.get("host") || env.allowedOrigins.includes(origin)) return next();
  } catch {
    /* rơi xuống 403 */
  }
  res.status(403).json({ error: { message: "Origin không được phép" } });
}
