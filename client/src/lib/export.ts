import { sleepDurationMin } from "@shared/dates";
import { moodMeta, type Bundle } from "@shared/domain";
import { fmt1 } from "@shared/format";

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const stamp = (today: string) => today.replaceAll("-", "");

export function exportJson(b: Bundle, today: string) {
  const blob = new Blob([JSON.stringify({ ...b, exportedAt: new Date().toISOString() }, null, 2)], { type: "application/json" });
  downloadBlob(blob, `wellnest-sao-luu-${stamp(today)}.json`);
}

export async function exportXlsx(b: Bundle, today: string) {
  const { default: writeExcelFile } = await import("write-excel-file/universal-single-thread");
  const head = (labels: string[]) => labels.map(value => ({ value, fontWeight: "bold" as const, backgroundColor: "#E4EEFB" }));
  const habitName = new Map(b.habits.map(h => [h.id, h]));
  const sortedJournal = [...b.journal].sort((x, y) => y.date.localeCompare(x.date));
  const sortedSleep = [...b.sleep].sort((x, y) => y.date.localeCompare(x.date));
  const sortedLogs = [...b.habitLogs].sort((x, y) => y.date.localeCompare(x.date));

  const sheets = [
    {
      sheet: "Nhật ký",
      columns: [{ width: 12 }, { width: 10 }, { width: 30 }, { width: 60 }, { width: 12 }, { width: 10 }, { width: 10 }, { width: 24 }],
      data: [
        head(["Ngày", "Loại", "Tiêu đề", "Nội dung", "Cảm xúc", "Năng lượng", "Căng thẳng", "Nhãn"]),
        ...sortedJournal.map(e => [e.date, e.kind === "checkin" ? "Check-in" : "Nhật ký", e.title, e.body, moodMeta(e.mood)?.label ?? "", e.energy ?? "", e.stress ?? "", e.tags.join(", ")]),
      ],
    },
    {
      sheet: "Giấc ngủ",
      columns: [{ width: 12 }, { width: 10 }, { width: 12 }, { width: 12 }, { width: 12 }, { width: 40 }],
      data: [
        head(["Ngày thức dậy", "Đi ngủ", "Thức dậy", "Số giờ ngủ", "Chất lượng (1-5)", "Ghi chú"]),
        ...sortedSleep.map(s => [s.date, s.bedtime, s.wakeTime, Math.round((sleepDurationMin(s.bedtime, s.wakeTime) / 60) * 10) / 10, s.quality, s.note]),
      ],
    },
    {
      sheet: "Thói quen",
      columns: [{ width: 12 }, { width: 24 }, { width: 10 }, { width: 10 }, { width: 10 }, { width: 12 }],
      data: [
        head(["Ngày", "Thói quen", "Đã làm", "Mục tiêu", "Đơn vị", "Hoàn thành"]),
        ...sortedLogs.map(l => {
          const h = habitName.get(l.habitId);
          return [l.date, h?.name ?? "(đã xóa)", l.count, h?.target ?? "", h?.unit ?? "", h ? (l.count >= h.target ? "Có" : "Chưa") : ""];
        }),
      ],
    },
    {
      sheet: "Tổng quan",
      columns: [{ width: 28 }, { width: 18 }],
      data: [
        head(["Chỉ số", "Giá trị"]),
        ["Ngày xuất", today],
        ["Số mục nhật ký", b.journal.length],
        ["Số đêm ngủ đã ghi", b.sleep.length],
        ["Giờ ngủ trung bình", b.sleep.length ? fmt1(b.sleep.reduce((a, s) => a + s.durationMin, 0) / b.sleep.length / 60) : "—"],
        ["Mục tiêu giờ ngủ", fmt1(b.settings.sleepGoalHours)],
        ["Thói quen đang theo dõi", b.habits.filter(h => !h.archived).length],
      ],
    },
  ];
  const blob = await writeExcelFile(sheets as never).toBlob();
  downloadBlob(blob, `wellnest-${stamp(today)}.xlsx`);
}
