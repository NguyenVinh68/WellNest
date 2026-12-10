import { TRPCClientError } from "@trpc/client";
import { ZodError } from "zod";

/** Gọn một lỗi bất kỳ thành câu tiếng Việt hiển thị cho người dùng. */
export function errMsg(e: unknown): string {
  if (e instanceof ZodError) return e.issues[0]?.message ?? "Dữ liệu chưa hợp lệ";
  if (e instanceof TRPCClientError) {
    if (e.message === "Failed to fetch" || /NetworkError|Load failed/i.test(e.message)) return "Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.";
    return e.message;
  }
  if (e instanceof Error) return e.message;
  return "Đã có lỗi xảy ra. Hãy thử lại.";
}
