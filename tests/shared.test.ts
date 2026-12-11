import { describe, expect, it } from "vitest";
import { addDays, bedtimeAxis, dateRange, diffDays, inQuietHours, isIsoDate, sleepDurationMin, startOfWeek, todayLocal, weekday } from "@shared/dates";
import { defaultSettings, journalInput, sleepInput, type Bundle, type Habit } from "@shared/domain";
import { bucketRates, buildDigest, countMap, habitStats, habitStreaks, localReflection, moodByDate, observations, sleepSummary, wellbeingScore } from "@shared/insights";

const habit = (over: Partial<Habit> = {}): Habit => ({ id: "h1", name: "Uống nước", icon: "drop", color: "#257de0", unit: "cốc", target: 8, step: 1, days: "1111111", sortOrder: 0, archived: false, ...over });
const bundle = (over: Partial<Bundle> = {}): Bundle => ({ version: 2, settings: defaultSettings(), habits: [], habitLogs: [], journal: [], sleep: [], ...over });

describe("dates", () => {
  it("validates ISO dates strictly", () => {
    expect(isIsoDate("2026-12-07")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("2026-1-7")).toBe(false);
  });
  it("adds days across month/year/leap boundaries without timezone drift", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(diffDays("2026-12-07", "2026-11-30")).toBe(7);
    expect(dateRange("2026-12-05", "2026-12-07")).toEqual(["2026-12-05", "2026-12-06", "2026-12-07"]);
  });
  it("todayLocal uses local calendar fields, not UTC (the original's bug for UTC+7)", () => {
    // 01:00 giờ địa phương: nếu dùng toISOString() sẽ ra ngày hôm trước ở UTC+7
    const d = new Date(2026, 11, 8, 1, 0, 0);
    expect(todayLocal(d)).toBe("2026-12-08");
  });
  it("computes weekday and week start", () => {
    expect(weekday("2026-12-07")).toBe(1); // Thứ hai
    expect(startOfWeek("2026-12-10", 1)).toBe("2026-12-07");
    expect(startOfWeek("2026-12-10", 0)).toBe("2026-12-06");
  });
  it("sleep duration crosses midnight", () => {
    expect(sleepDurationMin("23:30", "06:45")).toBe(435);
    expect(sleepDurationMin("01:00", "08:00")).toBe(420);
    expect(sleepDurationMin("22:00", "22:00")).toBe(1440);
  });
  it("bedtime axis keeps 00:30 after 23:00", () => {
    expect(bedtimeAxis("00:30")).toBeGreaterThan(bedtimeAxis("23:00"));
  });
  it("quiet hours wrap past midnight", () => {
    expect(inQuietHours(23 * 60, "22:30", "07:00")).toBe(true);
    expect(inQuietHours(3 * 60, "22:30", "07:00")).toBe(true);
    expect(inQuietHours(12 * 60, "22:30", "07:00")).toBe(false);
  });
});

describe("input schemas", () => {
  it("journal requires something meaningful and normalizes tags", () => {
    expect(journalInput.safeParse({ date: "2026-12-07" }).success).toBe(false);
    const ok = journalInput.parse({ date: "2026-12-07", body: "hi", tags: ["#Học", "học", "work"] });
    expect(ok.tags).toEqual(["học", "work"]);
    expect(journalInput.safeParse({ date: "2026-12-07", mood: "vui" }).success).toBe(true);
  });
  it("sleep rejects bad times", () => {
    expect(sleepInput.safeParse({ date: "2026-12-07", bedtime: "25:00", wakeTime: "06:00", quality: 3 }).success).toBe(false);
  });
});

describe("habit streaks", () => {
  const logs = (dates: string[], count = 8) => dates.map(date => ({ habitId: "h1", date, count }));
  it("counts consecutive days ending today", () => {
    const l = logs(["2026-12-05", "2026-12-06", "2026-12-07"]);
    expect(habitStreaks(habit(), countMap(l), l, "2026-12-07")).toEqual({ current: 3, best: 3 });
  });
  it("does not break the streak while today is still pending", () => {
    const l = logs(["2026-12-05", "2026-12-06"]);
    expect(habitStreaks(habit(), countMap(l), l, "2026-12-07").current).toBe(2);
  });
  it("breaks the streak after a missed day", () => {
    const l = logs(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-06"]);
    expect(habitStreaks(habit(), countMap(l), l, "2026-12-07")).toEqual({ current: 1, best: 3 });
  });
  it("partial progress below target does not count", () => {
    const l = [{ habitId: "h1", date: "2026-12-07", count: 3 }];
    expect(habitStreaks(habit(), countMap(l), l, "2026-12-07").current).toBe(0);
  });
  it("skips days outside the habit schedule", () => {
    // Chỉ T2 (1) và T4 (3): 2026-12-07 là T2, 2026-12-09 là T4
    const h = habit({ days: "0101000" });
    const l = logs(["2026-12-07", "2026-12-09"]);
    expect(habitStreaks(h, countMap(l), l, "2026-12-09").current).toBe(2);
  });
  it("completion rate does not count today as missed while it is still pending", () => {
    const l = logs(["2026-12-05", "2026-12-06"]);
    const b = bundle({ habits: [habit()], habitLogs: l });
    expect(habitStats(b, "2026-12-01", "2026-12-07", "2026-12-07")[0]).toMatchObject({ scheduled: 2, done: 2, rate: 1 });
    const done = [...l, { habitId: "h1", date: "2026-12-07", count: 8 }];
    expect(habitStats(bundle({ habits: [habit()], habitLogs: done }), "2026-12-01", "2026-12-07", "2026-12-07")[0]).toMatchObject({ scheduled: 3, done: 3 });
    const buckets = [{ key: "w", label: "w", from: "2026-12-01", to: "2026-12-07" }];
    expect(bucketRates(b, null, buckets, "2026-12-07")).toEqual([1]);
  });
});

describe("insights", () => {
  const sleeps = (n: number, bed: string, wake: string, endDate = "2026-12-07") =>
    Array.from({ length: n }, (_, i) => ({ id: `s${i}`, date: addDays(endDate, -i), bedtime: bed, wakeTime: wake, durationMin: sleepDurationMin(bed, wake), quality: 3, note: "" }));

  it("summarizes sleep including average bedtime across midnight", () => {
    const sleep = [...sleeps(2, "23:30", "06:30"), ...sleeps(2, "00:30", "07:30", "2026-12-03")];
    const s = sleepSummary(sleep, "2026-12-01", "2026-12-07", 480);
    expect(s.nights).toBe(4);
    expect(s.avgBedtime).toBe("00:00");
    expect(s.avgMin).toBe(420);
    expect(s.debtMin).toBe(240);
  });
  it("flags short sleep vs goal and uses cautious wording on correlations", () => {
    const sleep = sleeps(7, "00:00", "06:00");
    const obs = observations(bundle({ sleep }), "2026-12-01", "2026-12-07", "2026-12-07");
    expect(obs.find(o => o.id === "sleep-goal")?.tone).toBe("attention");
  });
  it("sleep↔mood observation needs enough days and includes the no-causation caveat", () => {
    const sleep = [...sleeps(4, "22:30", "06:30", "2026-12-07"), ...sleeps(4, "01:00", "06:00", "2026-12-03")];
    const journal = sleep.map((s, i) => ({ id: `j${i}`, date: s.date, kind: "checkin" as const, title: "", body: "", mood: s.durationMin >= 420 ? ("vui" as const) : ("metmoi" as const), energy: null, stress: null, tags: [], createdAt: "" }));
    const obs = observations(bundle({ sleep, journal }), "2026-11-25", "2026-12-07", "2026-12-07");
    const o = obs.find(x => x.id === "sleep-mood");
    expect(o).toBeTruthy();
    expect(o!.text).toContain("chưa chứng minh nguyên nhân");
    // Không đủ dữ liệu → không nhận xét
    expect(observations(bundle({ sleep: sleep.slice(0, 2), journal: journal.slice(0, 2) }), "2026-11-25", "2026-12-07", "2026-12-07").find(x => x.id === "sleep-mood")).toBeUndefined();
  });
  it("averages several moods on the same day", () => {
    const mk = (mood: "vui" | "buon") => ({ id: mood, date: "2026-12-07", kind: "note" as const, title: "x", body: "", mood, energy: null, stress: null, tags: [], createdAt: "" });
    expect(moodByDate([mk("vui"), mk("buon")]).get("2026-12-07")).toBe(3);
  });
  it("wellbeing score (1–10): null without data, drops thin criteria, renormalizes weights", () => {
    const from = "2026-12-01", to = "2026-12-07";
    expect(wellbeingScore(bundle(), from, to, to).score).toBeNull();
    // 5 đêm ngủ 8 giờ đều đặn lúc 23:00, mục tiêu mặc định 8 giờ → ngủ đủ và giờ đều đều trọn điểm; chưa có tâm trạng/thói quen
    const w = wellbeingScore(bundle({ sleep: sleeps(5, "23:00", "07:00") }), from, to, to);
    expect(w.criteria.find(c => c.id === "sleep")!.value).toBe(1);
    expect(w.criteria.find(c => c.id === "bedtime")!.value).toBe(1);
    expect(w.criteria.find(c => c.id === "mood")!.value).toBeNull();
    expect(w.score).toBe(10);
    // Chỉ 2 đêm → chưa đủ để chấm ngủ đủ (cùng ngưỡng 3 đêm như nhận xét ở trang Nhìn lại)
    expect(wellbeingScore(bundle({ sleep: sleeps(2, "23:00", "07:00") }), from, to, to).score).toBeNull();
    // Ngủ 4 giờ mỗi đêm → điểm ngủ đủ khoảng một nửa, không âm
    const short = wellbeingScore(bundle({ sleep: sleeps(5, "03:00", "07:00") }), from, to, to);
    expect(short.criteria.find(c => c.id === "sleep")!.value).toBeCloseTo(240 / 465, 3);
    // ngủ đủ 51,6% (trọng số 30) + giờ ngủ đều 100% (trọng số 15) → 67,7% → 1 + 9 × 0,677 ≈ 7,1/10
    expect(short.score).toBe(7.1);
  });
  it("local reflection handles empty and non-empty data", () => {
    expect(localReflection(buildDigest(bundle(), "2026-12-07"))).toContain("Chưa có dữ liệu");
    const text = localReflection(buildDigest(bundle({ sleep: sleeps(5, "23:00", "07:00") }), "2026-12-07"));
    expect(text).toContain("**Điểm đáng chú ý**");
    expect(text).toContain("không phải chẩn đoán");
  });
});
