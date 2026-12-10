/**
 * Tiện ích ngày/giờ.
 *
 * QUY ƯỚC QUAN TRỌNG: mọi "ngày" trong WellNest là chuỗi lịch địa phương của
 * người dùng, dạng YYYY-MM-DD. Phép tính ngày đều làm trên UTC của chuỗi đó
 * (không dùng giờ máy) để không bị lệch múi giờ. Chỉ `todayLocal()` đọc giờ
 * máy, và nó chỉ được gọi ở trình duyệt – máy chủ luôn nhận "hôm nay" từ client
 * thay vì tự suy ra bằng UTC (đây là lỗi của bản gốc với người dùng UTC+7).
 */

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY_MS = 86_400_000;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Ngày lịch địa phương của máy đang chạy (chỉ dùng ở trình duyệt). */
export function todayLocal(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const toUtc = (iso: string) => new Date(`${iso}T00:00:00Z`);

export function addDays(iso: string, n: number): string {
  return new Date(toUtc(iso).getTime() + n * DAY_MS).toISOString().slice(0, 10);
}

/** a - b tính bằng ngày. */
export function diffDays(a: string, b: string): number {
  return Math.round((toUtc(a).getTime() - toUtc(b).getTime()) / DAY_MS);
}

/** 0 = Chủ nhật … 6 = Thứ bảy */
export function weekday(iso: string): number {
  return toUtc(iso).getUTCDay();
}

export function dateRange(from: string, to: string): string[] {
  const out: string[] = [];
  const n = diffDays(to, from);
  for (let i = 0; i <= n; i++) out.push(addDays(from, i));
  return out;
}

/** Ngày đầu tuần chứa `iso`; weekStartsOn: 0 = CN, 1 = T2. */
export function startOfWeek(iso: string, weekStartsOn: 0 | 1 = 1): string {
  const wd = weekday(iso);
  const back = (wd - weekStartsOn + 7) % 7;
  return addDays(iso, -back);
}

export const monthKey = (iso: string) => iso.slice(0, 7);

export function startOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

export function daysInMonth(iso: string): number {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function addMonths(monthIso: string, n: number): string {
  const y = Number(monthIso.slice(0, 4));
  const m = Number(monthIso.slice(5, 7)) - 1 + n;
  const d = new Date(Date.UTC(y, m, 1));
  return d.toISOString().slice(0, 7) + "-01";
}

export const WEEKDAY_SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const;
export const WEEKDAY_LONG = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"] as const;

export function formatDateVi(iso: string, opts: { weekday?: boolean; year?: boolean } = {}): string {
  const [y, m, d] = iso.split("-").map(Number);
  const base = `${d} tháng ${m}${opts.year ? `, ${y}` : ""}`;
  return opts.weekday ? `${WEEKDAY_LONG[weekday(iso)]}, ${base}` : base;
}

export function formatDayMonth(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d}/${m}`;
}

/* ───── Giờ trong ngày ───── */

export function timeToMin(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function minToTime(min: number): string {
  const v = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`;
}

/** Thời lượng ngủ (phút) từ giờ đi ngủ → giờ thức dậy, tự xử lý qua nửa đêm. */
export function sleepDurationMin(bedtime: string, wakeTime: string): number {
  const bed = timeToMin(bedtime);
  const wake = timeToMin(wakeTime);
  const diff = wake - bed;
  return diff > 0 ? diff : diff + 1440;
}

/** Giờ đi ngủ → số phút trên trục "tối hôm trước" để tính trung bình qua nửa đêm. */
export function bedtimeAxis(bedtime: string): number {
  const t = timeToMin(bedtime);
  return t < 12 * 60 ? t + 1440 : t;
}

export function inQuietHours(nowMin: number, start: string, end: string): boolean {
  const s = timeToMin(start);
  const e = timeToMin(end);
  return s <= e ? nowMin >= s && nowMin < e : nowMin >= s || nowMin < e;
}
