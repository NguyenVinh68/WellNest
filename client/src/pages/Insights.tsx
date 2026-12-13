import { ChevronLeft, ChevronRight, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { addDays, addMonths, startOfMonth, WEEKDAY_LONG, weekday } from "@shared/dates";
import { moodMeta, MOODS } from "@shared/domain";
import { fmt1 } from "@shared/format";
import { moodByDate, moodSummary, observations } from "@shared/insights";
import { BarRows } from "@/components/charts/BarRows";
import { MoodCalendar } from "@/components/charts/MoodCalendar";
import { RhythmChart } from "@/components/charts/RhythmChart";
import { Reflection } from "@/components/Reflection";
import { StoryThread } from "@/components/StoryThread";
import { MiniMarkdown, PageHeader, Segmented } from "@/components/ui";
import { useData } from "@/data/DataProvider";
import { rhythmDays } from "@/data/useDerived";
import { cn } from "@/lib/cn";
import { trpc } from "@/lib/trpc";

const TONE: Record<string, string> = { positive: "border-good", attention: "border-warn", neutral: "border-line" };
const TONE_LABEL: Record<string, string> = { positive: "Điểm tích cực", attention: "Cần lưu ý", neutral: "Quan sát" };

export default function Insights() {
  const { bundle, today, mode } = useData();
  const [, nav] = useLocation();
  const [range, setRange] = useState<7 | 30 | 90>(30);
  const [month, setMonth] = useState(startOfMonth(today));
  const [picked, setPicked] = useState<string | null>(null);
  const from = addDays(today, -(range - 1));
  const goalMin = Math.round(bundle.settings.sleepGoalHours * 60);

  const obs = useMemo(() => observations(bundle, from, today, today), [bundle, from, today]);
  const ms = useMemo(() => moodSummary(bundle.journal, from, today), [bundle.journal, from, today]);
  const days = useMemo(() => rhythmDays(bundle, today, range), [bundle, today, range]);
  const history = trpc.ai.history.useQuery(undefined, { enabled: mode === "account", staleTime: 60_000 });

  // Phân bố cảm xúc và điểm trung bình theo thứ trong tuần
  const dist = MOODS.map(m => ({ label: `${m.emoji} ${m.label}`, value: ms.counts[m.key] ?? 0 }));
  const distMax = Math.max(1, ...dist.map(d => d.value));
  const byWeekday = useMemo(() => {
    // Tính theo NGÀY (điểm trung bình của ngày), không theo từng mục: một ngày có cả check-in lẫn nhật ký
    // trước đây bị đếm hai lần, làm sai cả điểm lẫn chú thích "N ngày".
    const sums = Array.from({ length: 7 }, () => ({ s: 0, n: 0 }));
    for (const [date, score] of moodByDate(bundle.journal)) {
      if (date < from || date > today) continue;
      const w = weekday(date);
      sums[w].s += score; sums[w].n++;
    }
    const order = bundle.settings.weekStartsOn === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
    return order.map(w => ({ label: WEEKDAY_LONG[w], value: sums[w].n >= 2 ? sums[w].s / sums[w].n : null, note: sums[w].n ? `${sums[w].n} ngày` : undefined }));
  }, [bundle.journal, bundle.settings.weekStartsOn, from, today]);

  const pickedEntries = picked ? bundle.journal.filter(e => e.date === picked) : [];
  const canNext = addMonths(month, 1) <= startOfMonth(today);

  return (
    <>
      <PageHeader title="Nhìn lại" sub="Các mối liên hệ trong dữ liệu của bạn – gợi ý để tự suy ngẫm, không phải kết luận">
        <Segmented label="Khoảng thời gian" value={range} onChange={setRange} options={[{ value: 7, label: "7 ngày" }, { value: 30, label: "30 ngày" }, { value: 90, label: "90 ngày" }]} />
        <button className="btn no-print" onClick={() => window.print()}><Printer size={17} /> In / lưu PDF</button>
      </PageHeader>

      <div className="space-y-5">
        <StoryThread days={days} range={range} />
        <Reflection days={range} />

        <section className="sheet p-5" aria-labelledby="obs-title">
          <h2 id="obs-title" className="hand text-xl">Quan sát từ dữ liệu</h2>
          <ul className="mt-3 space-y-2">
            {obs.map(o => (
              <li key={o.id} className={cn("rounded-lg border-l-4 bg-paper px-3 py-2 text-[0.95rem]", TONE[o.tone])}>
                <span className="mr-2 text-xs font-semibold text-ink-2">{TONE_LABEL[o.tone]}</span>{o.text}
              </li>
            ))}
          </ul>
        </section>

        <section className="sheet p-5">
          <h2 className="hand text-xl">Giấc ngủ và tâm trạng theo ngày</h2>
          <RhythmChart days={days} goalMin={goalMin} />
        </section>

        <div className="grid gap-5 md:grid-cols-2">
          <section className="sheet p-5" aria-labelledby="dist-title">
            <h2 id="dist-title" className="hand text-xl">Cảm xúc đã ghi</h2>
            <p className="hint mb-3">{ms.avg != null ? `Trung bình ${fmt1(ms.avg)}/5 trên ${ms.days} ngày` : "Chưa có ngày nào ghi cảm xúc"}</p>
            <BarRows rows={dist} max={distMax} format={v => `${v} lần`} />
          </section>
          <section className="sheet p-5" aria-labelledby="wd-title">
            <h2 id="wd-title" className="hand text-xl">Tâm trạng theo thứ</h2>
            <p className="hint mb-3">Điểm trung bình 1–5; chỉ hiện khi có từ 2 ngày trở lên.</p>
            <BarRows rows={byWeekday} max={5} format={v => fmt1(v)} />
          </section>
        </div>

        <section className="sheet p-5" aria-label="Lịch tâm trạng">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="hand text-xl">Lịch tâm trạng · tháng {Number(month.slice(5, 7))}/{month.slice(0, 4)}</h2>
            <div className="flex gap-1 no-print">
              <button className="btn btn-icon btn-sm" onClick={() => setMonth(addMonths(month, -1))} aria-label="Tháng trước"><ChevronLeft size={17} /></button>
              <button className="btn btn-icon btn-sm" onClick={() => setMonth(addMonths(month, 1))} disabled={!canNext} aria-label="Tháng sau"><ChevronRight size={17} /></button>
            </div>
          </div>
          <div className="mx-auto max-w-md">
            <MoodCalendar month={month} journal={bundle.journal} today={today} selected={picked} onSelect={d => setPicked(p => (p === d ? null : d))} weekStartsOn={bundle.settings.weekStartsOn} />
          </div>
          <p className="hint mt-3 text-center">Màu càng đậm, tâm trạng càng tích cực. Ô viền đứt là ngày chưa ghi.</p>
          {picked && (
            <div className="mt-4 rounded-lg border border-line bg-paper p-3 no-print">
              <p className="font-medium">{picked.split("-").reverse().join("/")}</p>
              {pickedEntries.length ? (
                <ul className="mt-1 space-y-1 text-sm">{pickedEntries.map(e => <li key={e.id}>{moodMeta(e.mood)?.emoji} {e.title || (e.kind === "checkin" ? "Check-in nhanh" : "Không có tiêu đề")}{e.body ? ` – ${e.body.slice(0, 120)}${e.body.length > 120 ? "…" : ""}` : ""}</li>)}</ul>
              ) : <p className="text-sm text-ink-2">Chưa có nhật ký ngày này.</p>}
              <button className="btn btn-sm mt-2" onClick={() => nav(`/journal?date=${picked}`)}>{pickedEntries.length ? "Thêm mục vào ngày này" : "Viết cho ngày này"}</button>
            </div>
          )}
        </section>

        {mode === "account" && !!history.data?.length && (
          <details className="sheet p-5 no-print">
            <summary className="cursor-pointer font-medium">Các bản AI đã viết ({history.data.length})</summary>
            <ul className="ruled mt-3">
              {history.data.map(h => (
                <li key={h.id} className="py-3">
                  <p className="hint mb-1">{h.rangeStart} → {h.rangeEnd} · tạo lúc {new Date(h.createdAt).toLocaleString("vi-VN")}</p>
                  <MiniMarkdown text={h.content} />
                </li>
              ))}
            </ul>
          </details>
        )}
        <p className="hint no-print">Tỷ lệ hoàn thành thói quen và biểu đồ chi tiết nằm ở trang Thói quen.</p>
      </div>
    </>
  );
}
