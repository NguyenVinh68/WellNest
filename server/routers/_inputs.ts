// Gom schema nhập liệu dùng chung để các router import từ một chỗ.
import { z } from "zod";
import { isIsoDate } from "@shared/dates";
export { habitCountInput, habitInput, journalInput, settingsSchema, sleepInput, bundleSchema } from "@shared/domain";
export const isIsoDateString = z.string().refine(isIsoDate, "Ngày không hợp lệ");
