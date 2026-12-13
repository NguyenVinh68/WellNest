/**
 * Phân tích dữ liệu – hàm thuần, chạy được cả ở trình duyệt (chế độ khách) và
 * máy chủ (tạo ngữ cảnh cho AI). Mọi nhận xét chỉ mô tả mối liên hệ có trong dữ
 * liệu người dùng; không chẩn đoán, không khẳng định nguyên nhân.
 */
import { addDays, bedtimeAxis, dateRange, diffDays, minToTime, weekday } from "./dates";
import type { Bundle, Habit, HabitLog, JournalEntry, MoodKey, SleepLog } from "./domain";
import { MOODS, moodMeta } from "./domain";
import { fmt1, fmtDuration, fmtHours, fmtPct } from "./format";

/* ───── Thói quen ───── */

export const scheduledOn = (h: Habit, date: string) => h.days[weekday(date)] === "1";

export function countMap(logs: HabitLog[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const l of logs) m.set(`${l.habitId}|${l.date}`, l.count);
  return m;
}
export const countOf = (m: Map<string, number>, habitId: string, date: string) => m.get(`${habitId}|${date}`) ?? 0;
export const isDone = (h: Habit, count: number) => count >= h.target;

/**
 * Chuỗi ngày liên tiếp hoàn thành. Ngày không nằm trong lịch của thói quen
 * không phá chuỗi; riêng "hôm nay" chưa xong thì chưa tính là đứt chuỗi.
 */
export function habitStreaks(h: Habit, counts: Map<string, number>, logs: HabitLog[], today: string): { current: number; best: number } {
  let first: string | null = null;
  for (const l of logs) if (l.habitId === h.id && l.count > 0 && (first === null || l.date < first)) first = l.date;
  if (!first || first > today) return { current: 0, best: 0 };
  let run = 0;
  let best = 0;
  for (let d = first; d <= today; d = addDays(d, 1)) {
    if (!scheduledOn(h, d)) continue;
    if (isDone(h, countOf(counts, h.id, d))) {
      run++;
      if (run > best) best = run;
    } else if (d !== today) {
      run = 0;
    }
  }
  return { current: run, best };
}

export type HabitStat = { habit: Habit; scheduled: number; done: number; rate: number | null; current: number; best: number };

/** Tỷ lệ hoàn thành tính trên các ngày theo lịch, bắt đầu từ lần check-in đầu tiên trong khoảng. */
export function habitStats(b: Bundle, from: string, to: string, today: string): HabitStat[] {
  const counts = countMap(b.habitLogs);
  return b.habits
    .filter(h => !h.archived)
    .map(h => {
      let first: string | null = null;
      for (const l of b.habitLogs) if (l.habitId === h.id && l.count > 0 && (first === null || l.date < first)) first = l.date;
      const start = first && first > from ? first : from;
      let scheduled = 0;
      let done = 0;
      if (first && first <= to) {
        for (const d of dateRange(start, to)) {
          if (d > today || !scheduledOn(h, d)) continue;
          const ok = isDone(h, countOf(counts, h.id, d));
          // Hôm nay chưa xong thì chưa tính là trượt (giống cách tính chuỗi), để tỷ lệ không tụt mỗi sáng.
          if (!ok && d === today) continue;
          scheduled++;
          if (ok) done++;
        }
      }
      const { current, best } = habitStreaks(h, counts, b.habitLogs, today);
      return { habit: h, scheduled, done, rate: scheduled > 0 ? done / scheduled : null, current, best };
    });
}

/* ───── Tâm trạng ───── */

/** Điểm tâm trạng trung bình mỗi ngày (từ mọi mục có chọn cảm xúc). */
export function moodByDate(journal: JournalEntry[]): Map<string, number> {
  const acc = new Map<string, number[]>();
  for (const e of journal) {
    const s = moodMeta(e.mood)?.score;
    if (!s) continue;
    const arr = acc.get(e.date) ?? [];
    arr.push(s);
    acc.set(e.date, arr);
  }
  return new Map([...acc].map(([d, v]) => [d, v.reduce((a, b) => a + b, 0) / v.length]));
}

export function sleepByDate(sleep: SleepLog[]): Map<string, SleepLog> {
  return new Map(sleep.map(s => [s.date, s]));
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(mean(xs.map(x => (x - m) ** 2)));
};

export type SleepSummary = { nights: number; avgMin: number | null; avgQuality: number | null; avgBedtime: string | null; bedtimeSdMin: number | null; goalMin: number; debtMin: number; goalHitRate: number | null };

export function sleepSummary(sleep: SleepLog[], from: string, to: string, goalMin: number): SleepSummary {
  const rows = sleep.filter(s => s.date >= from && s.date <= to);
  if (!rows.length) return { nights: 0, avgMin: null, avgQuality: null, avgBedtime: null, bedtimeSdMin: null, goalMin, debtMin: 0, goalHitRate: null };
  const axis = rows.map(r => bedtimeAxis(r.bedtime));
  return {
    nights: rows.length,
    avgMin: mean(rows.map(r => r.durationMin)),
    avgQuality: mean(rows.map(r => r.quality)),
    avgBedtime: minToTime(mean(axis)),
    bedtimeSdMin: rows.length >= 2 ? sd(axis) : null,
    goalMin,
    debtMin: rows.reduce((a, r) => a + Math.max(0, goalMin - r.durationMin), 0),
    goalHitRate: rows.filter(r => r.durationMin >= goalMin - 15).length / rows.length,
  };
}

export type MoodSummary = { days: number; avg: number | null; counts: Partial<Record<MoodKey, number>>; trend: "up" | "down" | "flat" | null };

export function moodSummary(journal: JournalEntry[], from: string, to: string): MoodSummary {
  const inRange = journal.filter(e => e.date >= from && e.date <= to);
  const byDay = moodByDate(inRange);
  const counts: Partial<Record<MoodKey, number>> = {};
  for (const e of inRange) if (e.mood) counts[e.mood] = (counts[e.mood] ?? 0) + 1;
  const days = [...byDay.keys()].sort();
  let trend: MoodSummary["trend"] = null;
  if (days.length >= 6) {
    const half = Math.floor(days.length / 2);
    const a = mean(days.slice(0, half).map(d => byDay.get(d)!));
    const b = mean(days.slice(days.length - half).map(d => byDay.get(d)!));
    trend = b - a >= 0.4 ? "up" : a - b >= 0.4 ? "down" : "flat";
  }
  return { days: days.length, avg: days.length ? mean(days.map(d => byDay.get(d)!)) : null, counts, trend };
}

/* ───── Nhận xét ───── */

export type Observation = { id: string; tone: "positive" | "attention" | "neutral"; text: string };

const CAVEAT = "Đây chỉ là mối liên hệ trong dữ liệu của bạn, chưa chứng minh nguyên nhân.";

export function observations(b: Bundle, from: string, to: string, today: string): Observation[] {
  const out: Observation[] = [];
  const goalMin = Math.round(b.settings.sleepGoalHours * 60);
  const sl = sleepSummary(b.sleep, from, to, goalMin);

  if (sl.nights >= 3 && sl.avgMin != null) {
    if (sl.avgMin >= goalMin - 15) out.push({ id: "sleep-goal", tone: "positive", text: `Bạn ngủ trung bình ${fmtHours(sl.avgMin)} mỗi đêm (${sl.nights} đêm đã ghi), đạt mục tiêu ${fmt1(b.settings.sleepGoalHours)} giờ.` });
    else out.push({ id: "sleep-goal", tone: "attention", text: `Bạn ngủ trung bình ${fmtHours(sl.avgMin)} mỗi đêm (${sl.nights} đêm đã ghi), thấp hơn mục tiêu ${fmt1(b.settings.sleepGoalHours)} giờ khoảng ${Math.round(goalMin - sl.avgMin)} phút mỗi đêm.` });
  }
  if (sl.nights >= 4 && sl.bedtimeSdMin != null && sl.avgBedtime) {
    const s = Math.round(sl.bedtimeSdMin);
    if (s <= 30) out.push({ id: "bedtime-steady", tone: "positive", text: `Giờ đi ngủ khá đều: quanh ${sl.avgBedtime}, lệch khoảng ${s} phút.` });
    else if (s >= 60) out.push({ id: "bedtime-varied", tone: "attention", text: `Giờ đi ngủ dao động khá nhiều (khoảng ${fmtDuration(s)} quanh mốc ${sl.avgBedtime}).` });
  }

  // Giấc ngủ ↔ tâm trạng cùng ngày
  const mood = moodByDate(b.journal);
  const longSleep: number[] = [];
  const shortSleep: number[] = [];
  for (const s of b.sleep) {
    if (s.date < from || s.date > to) continue;
    const m = mood.get(s.date);
    if (m == null) continue;
    (s.durationMin >= 7 * 60 ? longSleep : shortSleep).push(m);
  }
  if (longSleep.length >= 3 && shortSleep.length >= 3) {
    const a = mean(longSleep);
    const c = mean(shortSleep);
    if (Math.abs(a - c) >= 0.4)
      out.push({ id: "sleep-mood", tone: "neutral", text: `Những ngày bạn ngủ từ 7 giờ trở lên, tâm trạng trung bình là ${fmt1(a)}/5, so với ${fmt1(c)}/5 vào những ngày ngủ ngắn hơn (${longSleep.length} và ${shortSleep.length} ngày). ${CAVEAT}` });
  }

  // Thói quen ↔ tâm trạng
  const counts = countMap(b.habitLogs);
  const habitMood: { text: string; diff: number }[] = [];
  for (const h of b.habits.filter(x => !x.archived)) {
    const yes: number[] = [];
    const no: number[] = [];
    for (const d of dateRange(from, to)) {
      const m = mood.get(d);
      if (m == null || d > today || !scheduledOn(h, d)) continue;
      const ok = isDone(h, countOf(counts, h.id, d));
      if (!ok && d === today) continue; // hôm nay có thể còn đang làm dở
      (ok ? yes : no).push(m);
    }
    if (yes.length >= 4 && no.length >= 4) {
      const diff = mean(yes) - mean(no);
      if (Math.abs(diff) >= 0.4)
        habitMood.push({ diff, text: `Vào những ngày hoàn thành “${h.name}”, tâm trạng trung bình là ${fmt1(mean(yes))}/5, so với ${fmt1(mean(no))}/5 vào những ngày chưa hoàn thành (${yes.length} và ${no.length} ngày). ${CAVEAT}` });
    }
  }
  habitMood.sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff));
  for (const [i, h] of habitMood.slice(0, 1).entries()) out.push({ id: `habit-mood-${i}`, tone: "neutral", text: h.text });

  // Chuỗi & tỷ lệ
  const stats = habitStats(b, from, to, today);
  const topStreak = [...stats].sort((x, y) => y.current - x.current)[0];
  if (topStreak && topStreak.current >= 3) out.push({ id: "streak", tone: "positive", text: `Chuỗi đang chạy dài nhất: “${topStreak.habit.name}” – ${topStreak.current} ngày liên tiếp.` });
  const lowest = stats.filter(s => s.scheduled >= 5 && s.rate != null).sort((x, y) => x.rate! - y.rate!)[0];
  if (lowest && lowest.rate! < 0.4)
    out.push({ id: "habit-low", tone: "attention", text: `“${lowest.habit.name}” mới hoàn thành ${fmtPct(lowest.rate!)} số ngày theo lịch. Thử hạ mục tiêu xuống mức dễ hơn thay vì bỏ hẳn – giữ được nhịp quan trọng hơn làm nhiều.` });

  const ms = moodSummary(b.journal, from, to);
  if (ms.trend === "up") out.push({ id: "mood-up", tone: "positive", text: "Tâm trạng nửa sau của khoảng thời gian này nhỉnh hơn nửa đầu." });
  if (ms.trend === "down") out.push({ id: "mood-down", tone: "attention", text: "Tâm trạng nửa sau của khoảng thời gian này thấp hơn nửa đầu. Nếu điều này kéo dài và làm bạn khó chịu, hãy chia sẻ với người thân hoặc chuyên gia." });

  if (!out.length) out.push({ id: "need-data", tone: "neutral", text: "Cần thêm vài ngày ghi chép (giấc ngủ, cảm xúc, thói quen) để thấy được xu hướng đáng tin." });
  return out.slice(0, 6);
}

/* ───── Điểm chăm sóc bản thân ───── */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export type ScoreCriterion = {
  id: "sleep" | "bedtime" | "mood" | "habits";
  label: string;
  weight: number;
  /** 0–1, hoặc null khi chưa đủ dữ liệu (tiêu chí đó không tính vào tổng) */
  value: number | null;
  note: string;
};
/** score: thang 1–10 (một chữ số thập phân), null khi chưa tiêu chí nào đủ dữ liệu */
export type WellbeingScore = { score: number | null; criteria: ScoreCriterion[] };

/** Quy tỷ lệ 0–1 về thang điểm 1–10, làm tròn 1 chữ số thập phân. */
export const toTen = (v: number) => Math.round((1 + 9 * clamp01(v)) * 10) / 10;


/**
 * Điểm 1–10 cho một quãng ngày, chấm theo đúng các tiêu chí trang Nhìn lại dùng để nhận xét,
 * với cùng ngưỡng dữ liệu tối thiểu (để điểm không dựa trên 1–2 ngày ngẫu nhiên):
 *  - Ngủ đủ (30%):        trung bình giờ ngủ / mục tiêu (dung sai 15 phút như nhận xét "đạt mục tiêu"), cần ≥ 3 đêm
 *  - Giờ ngủ đều (15%):   độ lệch giờ đi ngủ ≤ 30 phút = trọn điểm, ≥ 90 phút = 0, cần ≥ 4 đêm
 *  - Tâm trạng (25%):     điểm trung bình 1–5 quy về 0–1, cần ≥ 3 ngày
 *  - Thói quen (30%):     tỷ lệ hoàn thành các ngày theo lịch (hôm nay chưa xong không tính là trượt), cần ≥ 3 lượt theo lịch
 * Tiêu chí thiếu dữ liệu bị bỏ ra và trọng số được chia lại cho các tiêu chí còn lại.
 * Đây là thước đo để tự theo dõi, không phải đánh giá sức khỏe.
 */
export function wellbeingScore(b: Bundle, from: string, to: string, today: string): WellbeingScore {
  const goalMin = Math.round(b.settings.sleepGoalHours * 60);
  const sl = sleepSummary(b.sleep, from, to, goalMin);
  const ms = moodSummary(b.journal, from, to);
  const hs = habitStats(b, from, to, today);
  const sched = hs.reduce((a, h) => a + h.scheduled, 0);
  const done = hs.reduce((a, h) => a + h.done, 0);

  const criteria: ScoreCriterion[] = [
    {
      id: "sleep", label: "Ngủ đủ giấc", weight: 30,
      value: sl.nights >= 3 && sl.avgMin != null ? clamp01(sl.avgMin / Math.max(1, goalMin - 15)) : null,
      note: sl.nights >= 3 && sl.avgMin != null ? `Trung bình ${fmtHours(sl.avgMin)}, mục tiêu ${fmt1(b.settings.sleepGoalHours)} giờ` : `Cần ít nhất 3 đêm (mới có ${sl.nights})`,
    },
    {
      id: "bedtime", label: "Giờ ngủ đều", weight: 15,
      value: sl.nights >= 4 && sl.bedtimeSdMin != null ? clamp01((90 - sl.bedtimeSdMin) / 60) : null,
      note: sl.nights >= 4 && sl.bedtimeSdMin != null ? `Lệch khoảng ${fmtDuration(Math.round(sl.bedtimeSdMin))} quanh ${sl.avgBedtime}` : `Cần ít nhất 4 đêm (mới có ${sl.nights})`,
    },
    {
      id: "mood", label: "Tâm trạng", weight: 25,
      value: ms.days >= 3 && ms.avg != null ? clamp01((ms.avg - 1) / 4) : null,
      note: ms.days >= 3 && ms.avg != null ? `Trung bình ${fmt1(ms.avg)}/5 trên ${ms.days} ngày` : `Cần ít nhất 3 ngày ghi cảm xúc (mới có ${ms.days})`,
    },
    {
      id: "habits", label: "Thói quen", weight: 30,
      value: sched >= 3 ? done / sched : null,
      note: sched >= 3 ? `Hoàn thành ${done}/${sched} lượt theo lịch` : "Cần ít nhất 3 lượt thói quen theo lịch",
    },
  ];
  const counted = criteria.filter(c => c.value != null);
  const totalW = counted.reduce((a, c) => a + c.weight, 0);
  // Thang 1–10, một chữ số thập phân: 0% → 1 điểm, 100% → 10 điểm (không có điểm 0, như cách chấm quen thuộc).
  const score = totalW ? toTen(counted.reduce((a, c) => a + c.weight * c.value!, 0) / totalW) : null;
  return { score, criteria };
}

/* ───── Tóm tắt tuần (dùng cho AI và bản tóm tắt cục bộ) ───── */

export type Digest = {
  from: string;
  to: string;
  days: number;
  journalCount: number;
  sleep: SleepSummary;
  mood: MoodSummary;
  habits: { name: string; unit: string; target: number; scheduled: number; done: number; rate: number | null; current: number; best: number }[];
  observations: Observation[];
};

export function buildDigest(b: Bundle, today: string, days = 7): Digest {
  const from = addDays(today, -(days - 1));
  const goalMin = Math.round(b.settings.sleepGoalHours * 60);
  return {
    from,
    to: today,
    days,
    journalCount: b.journal.filter(e => e.date >= from && e.date <= today).length,
    sleep: sleepSummary(b.sleep, from, today, goalMin),
    mood: moodSummary(b.journal, from, today),
    habits: habitStats(b, from, today, today).map(s => ({ name: s.habit.name, unit: s.habit.unit, target: s.habit.target, scheduled: s.scheduled, done: s.done, rate: s.rate, current: s.current, best: s.best })),
    observations: observations(b, from, today, today),
  };
}

export const hasAnyData = (d: Digest) => d.journalCount > 0 || d.sleep.nights > 0 || d.habits.some(h => h.done > 0 || h.scheduled > 0);

/** Bản tóm tắt cục bộ: luôn dùng được, không gửi dữ liệu đi đâu. Định dạng markdown đơn giản (đậm + gạch đầu dòng). */
export function localReflection(d: Digest): string {
  if (!hasAnyData(d)) return "Chưa có dữ liệu trong giai đoạn này. Một dòng nhật ký hay một lần check-in nhỏ cũng đủ để bắt đầu.";
  const lines: string[] = ["**Điểm đáng chú ý**"];
  const notable: string[] = [];
  if (d.sleep.nights) notable.push(`Đã ghi ${d.sleep.nights} đêm ngủ${d.sleep.avgMin != null ? `, trung bình ${fmtHours(d.sleep.avgMin)}` : ""}.`);
  if (d.journalCount) notable.push(`Đã viết ${d.journalCount} mục nhật ký/check-in.`);
  const doneTotal = d.habits.reduce((a, h) => a + h.done, 0);
  const schedTotal = d.habits.reduce((a, h) => a + h.scheduled, 0);
  if (schedTotal) notable.push(`Hoàn thành ${doneTotal}/${schedTotal} lượt thói quen theo lịch.`);
  lines.push(...(notable.length ? notable : ["Dữ liệu còn ít, nhưng đã là một khởi đầu."]).map(t => `- ${t}`));

  lines.push("", "**Nhịp nghỉ ngơi và cảm xúc**");
  const rest = d.observations.filter(o => o.id !== "need-data").map(o => `- ${o.text}`);
  if (d.mood.avg != null) rest.unshift(`- Tâm trạng trung bình ${fmt1(d.mood.avg)}/5 trên ${d.mood.days} ngày có ghi cảm xúc.`);
  lines.push(...(rest.length ? rest : ["- Chưa đủ dữ liệu để nhận ra xu hướng rõ ràng."]));

  lines.push("", "**Một gợi ý nhẹ nhàng**");
  const obs = new Set(d.observations.map(o => o.id));
  let tip = "Giữ nhịp hiện tại và thử ghi thêm một dòng về cảm xúc mỗi tối – dữ liệu càng đều, nhận xét càng đáng tin.";
  if (obs.has("bedtime-varied")) tip = "Thử chọn một mốc đi ngủ cố định trong 3 đêm tới, dù chỉ cần đúng mốc trong khoảng ±30 phút.";
  else if (obs.has("sleep-goal") && d.observations.find(o => o.id === "sleep-goal")?.tone === "attention") tip = "Thử đi ngủ sớm hơn 15 phút trong vài đêm tới rồi xem cơ thể phản hồi thế nào.";
  else if (obs.has("habit-low")) tip = "Chọn một thói quen và hạ mục tiêu xuống mức rất nhỏ (ví dụ 5 phút) để giữ chuỗi trước, tăng dần sau.";
  lines.push(tip);
  lines.push("", "_Đây là tổng hợp từ dữ liệu bạn nhập, không phải chẩn đoán hay tư vấn y tế._");
  return lines.join("\n");
}

/** Các mood theo thứ tự hiển thị – tiện cho biểu đồ phân bố. */
export const MOOD_ORDER = MOODS.map(m => m.key);
export { diffDays };

/* ───── Xu hướng theo mốc thời gian (tuần/tháng) ───── */

export type Bucket = { key: string; label: string; from: string; to: string };

/** Tỷ lệ hoàn thành trong từng mốc, cho một thói quen hoặc gộp tất cả (habitId = null). null = chưa có ngày nào theo lịch. */
export function bucketRates(b: Bundle, habitId: string | null, buckets: Bucket[], today: string): (number | null)[] {
  const counts = countMap(b.habitLogs);
  const hs = b.habits.filter(h => (habitId ? h.id === habitId : !h.archived));
  const firstLog = new Map<string, string>();
  for (const l of b.habitLogs) if (l.count > 0) { const cur = firstLog.get(l.habitId); if (!cur || l.date < cur) firstLog.set(l.habitId, l.date); }
  return buckets.map(bk => {
    let scheduled = 0;
    let done = 0;
    for (const h of hs) {
      const first = firstLog.get(h.id);
      if (!first) continue;
      for (const d of dateRange(bk.from > first ? bk.from : first, bk.to < today ? bk.to : today)) {
        if (!scheduledOn(h, d)) continue;
        const ok = isDone(h, countOf(counts, h.id, d));
        if (!ok && d === today) continue; // hôm nay chưa xong: chưa tính là trượt
        scheduled++;
        if (ok) done++;
      }
    }
    return scheduled ? done / scheduled : null;
  });
}
