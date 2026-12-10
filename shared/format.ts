/** Định dạng số theo kiểu Việt Nam (dấu phẩy thập phân). */
export const fmt1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1).replace(".", ",");

/** 432 → "7,2 giờ" */
export const fmtHours = (min: number) => `${fmt1(min / 60)} giờ`;

/** 432 → "7 giờ 12 phút"; 45 → "45 phút"; 420 → "7 giờ" */
export function fmtDuration(min: number): string {
  const total = Math.max(0, Math.round(min));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} phút`;
  return m === 0 ? `${h} giờ` : `${h} giờ ${m} phút`;
}

export const fmtPct = (ratio: number) => `${Math.round(ratio * 100)}%`;
