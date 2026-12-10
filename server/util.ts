import { TRPCError } from "@trpc/server";
import { addDays, diffDays } from "@shared/dates";

/** Lỗi trùng khóa duy nhất của MySQL, kể cả khi drizzle bọc lỗi trong `cause`. */
export function isDupEntry(e: unknown): boolean {
  const err = e as { code?: string; errno?: number; cause?: unknown } | null;
  if (!err) return false;
  if (err.code === "ER_DUP_ENTRY" || err.errno === 1062) return true;
  return err.cause ? isDupEntry(err.cause) : false;
}

export const utcToday = () => new Date().toISOString().slice(0, 10);

/**
 * Máy chủ KHÔNG tự đoán "hôm nay" theo UTC (lỗi của bản gốc với người dùng UTC+7).
 * Client gửi ngày địa phương của họ; ta chỉ kiểm tra nó hợp lý (lệch tối đa ±1 ngày so với UTC).
 */
export function assertPlausibleToday(today: string) {
  const d = diffDays(today, utcToday());
  if (d < -1 || d > 1) throw new TRPCError({ code: "BAD_REQUEST", message: "Ngày trên thiết bị của bạn lệch quá nhiều so với máy chủ" });
}

export function toId(id: string): number {
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) throw new TRPCError({ code: "BAD_REQUEST", message: "Mã không hợp lệ" });
  return n;
}

export { addDays };
