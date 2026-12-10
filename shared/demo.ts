import { addDays, dateRange, minToTime, timeToMin, sleepDurationMin, weekday } from "./dates";
import { defaultSettings, type Bundle, type Habit, type MoodKey } from "./domain";

/** PRNG xác định (mulberry32) để dữ liệu mẫu luôn giống nhau với cùng `seed`. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NOTES: { title: string; body: string; mood: MoodKey; tags: string[] }[] = [
  { title: "Sáng chậm rãi", body: "Dậy sớm, pha một tách trà và ngồi nhìn ra cửa sổ mười phút. Đầu óc nhẹ hẳn.", mood: "binhyen", tags: ["buổi sáng"] },
  { title: "Xong việc đã trì hoãn", body: "Cuối cùng cũng gửi xong báo cáo. Cảm giác nhẹ như vừa đặt xuống một túi đồ nặng.", mood: "vui", tags: ["công việc"] },
  { title: "Hơi quá tải", body: "Họp liên tục, chưa kịp ăn trưa đàng hoàng. Tối nay cần đi ngủ sớm hơn.", mood: "cangthang", tags: ["công việc"] },
  { title: "Đi bộ sau bữa tối", body: "Đi bộ quanh khu nhà khoảng 25 phút, nghe podcast. Ngủ chắc sẽ ngon hơn.", mood: "binhyen", tags: ["vận động"] },
  { title: "Một ngày bình thường", body: "Không có gì đặc biệt nhưng cũng không tệ. Học xong hai chương.", mood: "on", tags: ["học tập"] },
  { title: "Mệt từ chiều", body: "Đêm qua ngủ muộn nên chiều xuống năng lượng. Uống thêm nước và nghỉ một chút.", mood: "metmoi", tags: ["giấc ngủ"] },
  { title: "Cà phê với bạn cũ", body: "Nói chuyện cả buổi chiều, về nhà thấy vui và nhẹ lòng.", mood: "vui", tags: ["bạn bè"] },
  { title: "Hơi chạnh lòng", body: "Nhớ nhà một chút. Gọi điện cho mẹ rồi thấy đỡ hơn.", mood: "buon", tags: ["gia đình"] },
  { title: "Đọc sách trước khi ngủ", body: "Tắt điện thoại sớm, đọc 15 phút. Mắt díp lại nhanh hơn thường lệ.", mood: "binhyen", tags: ["giấc ngủ", "đọc sách"] },
  { title: "Deadline gần", body: "Còn nhiều thứ chưa xong nhưng đã chia nhỏ ra từng việc. Bớt lo hơn.", mood: "on", tags: ["công việc"] },
];

/** Dữ liệu mẫu ~`days` ngày kết thúc ở `today`, để thử giao diện / chụp ảnh portfolio. */
export function makeDemoBundle(today: string, days = 75, seed = 7): Bundle {
  const rand = rng(seed);
  const habits: Habit[] = [
    { id: "demo-water", name: "Uống nước", icon: "drop", color: "#257de0", unit: "cốc", target: 8, step: 1, days: "1111111", sortOrder: 0, archived: false },
    { id: "demo-walk", name: "Đi bộ", icon: "walk", color: "#00b894", unit: "phút", target: 30, step: 10, days: "1111111", sortOrder: 1, archived: false },
    { id: "demo-read", name: "Đọc sách", icon: "book", color: "#6a4ce2", unit: "phút", target: 15, step: 5, days: "1111111", sortOrder: 2, archived: false },
    { id: "demo-med", name: "Thiền", icon: "lotus", color: "#f47230", unit: "phút", target: 10, step: 5, days: "0111110", sortOrder: 3, archived: false },
  ];
  const b: Bundle = { version: 2, settings: defaultSettings(), habits, habitLogs: [], journal: [], sleep: [] };
  let n = 0;
  for (const date of dateRange(addDays(today, -(days - 1)), today)) {
    const wd = weekday(date);
    const weekend = wd === 0 || wd === 6;
    const isToday = date === today;

    // Giấc ngủ: cuối tuần muộn hơn; thỉnh thoảng bỏ ghi
    let sleepMin: number | null = null;
    if (!isToday && rand() > 0.12) {
      const bed = timeToMin("22:30") + (weekend ? 55 : 0) + Math.round((rand() - 0.4) * 80);
      const dur = Math.round((6.2 + rand() * 2.1 + (weekend ? 0.3 : 0)) * 60);
      const bedtime = minToTime(bed);
      const wakeTime = minToTime(bed + dur);
      sleepMin = sleepDurationMin(bedtime, wakeTime);
      b.sleep.push({ id: `demo-s${n}`, date, bedtime, wakeTime, durationMin: sleepMin, quality: Math.max(1, Math.min(5, Math.round(sleepMin / 100 - 0.4 + (rand() - 0.5)))), note: "" });
    }

    // Thói quen
    for (const h of habits) {
      if (h.days[wd] !== "1" || isToday) continue;
      const r = rand();
      const full = r < (h.id === "demo-water" ? 0.65 : h.id === "demo-med" ? 0.45 : 0.55);
      const count = full ? h.target : r < 0.8 ? Math.round((h.target * (0.3 + rand() * 0.5)) / h.step) * h.step : 0;
      if (count > 0) b.habitLogs.push({ habitId: h.id, date, count });
    }

    // Tâm trạng: ngủ đủ → dễ tốt hơn (chỉ là dữ liệu mẫu)
    if (!isToday && rand() > 0.2) {
      const good = (sleepMin ?? 400) >= 420;
      const pool = NOTES.filter(x => (good ? ["vui", "binhyen", "on"] : ["metmoi", "cangthang", "buon", "on"]).includes(x.mood));
      const note = pool[Math.floor(rand() * pool.length)];
      if (rand() > 0.45) b.journal.push({ id: `demo-j${n}`, date, kind: "note", title: note.title, body: note.body, mood: note.mood, energy: good ? 4 : 2, stress: good ? 2 : 4, tags: note.tags, createdAt: `${date}T12:00:00.000Z` });
      else b.journal.push({ id: `demo-c${n}`, date, kind: "checkin", title: "", body: "", mood: note.mood, energy: good ? 4 : 2, stress: good ? 2 : 4, tags: [], createdAt: `${date}T12:00:00.000Z` });
    }
    n++;
  }
  return b;
}
