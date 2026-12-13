import { Flame, Minus, Pencil, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { addDays, formatDateVi } from "@shared/dates";
import { moodMeta, type Habit, type MoodKey } from "@shared/domain";
import { fmt1, fmtDuration } from "@shared/format";
import { habitStreaks, countOf, scheduledOn, isDone, toTen, wellbeingScore } from "@shared/insights";
import { Link } from "wouter";
import { RhythmChart } from "@/components/charts/RhythmChart";
import { JournalEditor, SleepEditor } from "@/components/editors";
import { Reflection } from "@/components/Reflection";
import { MoodPicker, Rating, PageHeader } from "@/components/ui";
import { useData } from "@/data/DataProvider";
import { rhythmDays, useDerived } from "@/data/useDerived";
import { cn } from "@/lib/cn";
import { errMsg } from "@/lib/errors";
import { HabitGlyph } from "@/lib/icons";

function greeting(name: string | null) {
  const h = new Date().getHours();
  const part = h < 11 ? "Chào buổi sáng" : h < 14 ? "Chào buổi trưa" : h < 18 ? "Chào buổi chiều" : "Chào buổi tối";
  return name ? `${part}, ${name}` : part;
}

function MoodCheckin() {
  const { bundle, today, saveJournal } = useData();
  const existing = bundle.journal.find(e => e.kind === "checkin" && e.date === today) ?? null;
  const [writeOpen, setWriteOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const mood = existing?.mood ?? null;

  async function patch(p: { mood?: MoodKey | null; energy?: number | null; stress?: number | null }) {
    const next = { mood: existing?.mood ?? null, energy: existing?.energy ?? null, stress: existing?.stress ?? null, ...p };
    if (!next.mood) return; // check-in cần có cảm xúc; bỏ chọn thì giữ nguyên bản đã lưu
    setSaving(true);
    try { await saveJournal({ id: existing?.id, date: today, kind: "checkin", title: "", body: "", tags: [], ...next }); } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  }

  return (
    <section className="sheet p-5" aria-labelledby="mood-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="mood-title" className="hand text-xl">Hôm nay bạn thấy thế nào?</h2>
        <span className="hint" aria-live="polite">{saving ? "Đang lưu…" : existing ? `Đã ghi ${moodMeta(existing.mood)?.label.toLowerCase()}` : "Chạm để ghi nhanh"}</span>
      </div>
      <div className="mt-3"><MoodPicker size="lg" value={mood} onChange={m => m && void patch({ mood: m })} /></div>
      {mood && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Rating label="Năng lượng" low="Cạn" high="Tràn đầy" value={existing?.energy ?? null} onChange={v => void patch({ energy: v })} />
          <Rating label="Mức căng thẳng" low="Thư thái" high="Rất cao" value={existing?.stress ?? null} onChange={v => void patch({ stress: v })} />
        </div>
      )}
      <div className="mt-4"><button className="btn btn-sm" onClick={() => setWriteOpen(true)}><Pencil size={15} /> Viết thêm vài dòng</button></div>
      <JournalEditor open={writeOpen} onClose={() => setWriteOpen(false)} defaultMood={mood} />
    </section>
  );
}

function HabitRow({ habit, count, streak, onSet }: { habit: Habit; count: number; streak: number; onSet: (n: number) => void }) {
  const counter = habit.target > 1;
  const done = isDone(habit, count);
  const pct = Math.min(100, (count / habit.target) * 100);
  return (
    <li className="flex items-center gap-3 py-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${habit.color} 16%, var(--surface))`, color: habit.color }}><HabitGlyph icon={habit.icon} className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2">
          <span className={cn("font-medium", done && "text-ink-2 line-through decoration-1")}>{habit.name}</span>
          {streak >= 2 && <span className="inline-flex items-center gap-0.5 text-xs font-medium text-warn" title="Chuỗi ngày liên tiếp"><Flame size={13} aria-hidden /> {streak} ngày</span>}
        </div>
        {counter ? (
          <div className="mt-1 flex items-center gap-2">
            <span className="h-1.5 min-w-0 flex-1 max-w-40 overflow-hidden rounded-full bg-grid" role="progressbar" aria-valuemin={0} aria-valuemax={habit.target} aria-valuenow={Math.min(count, habit.target)} aria-label={`${habit.name}: ${count} trên ${habit.target}`}><span className="block h-full rounded-full transition-[width]" style={{ width: `${pct}%`, background: habit.color }} /></span>
            <span className="shrink-0 whitespace-nowrap text-sm tabular-nums text-ink-2">{count}/{habit.target} {habit.unit}</span>
          </div>
        ) : <span className="hint">{done ? "Đã xong" : "Chưa làm"}</span>}
      </div>
      {counter ? (
        <div className="flex items-center gap-1">
          <button className="btn btn-icon btn-sm" onClick={() => onSet(Math.max(0, count - habit.step))} disabled={count === 0} aria-label={`Giảm ${habit.name}`}><Minus size={16} /></button>
          <button className={cn("btn btn-icon", done ? "" : "btn-primary")} onClick={() => onSet(count + habit.step)} aria-label={`Thêm ${habit.step} ${habit.unit} cho ${habit.name}`}><Plus size={18} /></button>
        </div>
      ) : (
        <button role="switch" aria-checked={done} aria-label={habit.name} onClick={() => onSet(done ? 0 : 1)} className={cn("grid h-10 w-10 place-items-center rounded-full border-2 transition-colors", done ? "border-transparent text-white" : "border-line text-transparent hover:border-accent")} style={done ? { background: habit.color } : undefined}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 13l4 4L19 7" /></svg>
        </button>
      )}
    </li>
  );
}

function HabitsToday() {
  const { bundle, today, setHabitCount } = useData();
  const { counts, activeHabits } = useDerived(bundle);
  const due = activeHabits.filter(h => scheduledOn(h, today));
  const streaks = useMemo(() => new Map(due.map(h => [h.id, habitStreaks(h, counts, bundle.habitLogs, today).current])), [due, counts, bundle.habitLogs, today]);
  const doneN = due.filter(h => isDone(h, countOf(counts, h.id, today))).length;
  const set = (h: Habit) => (n: number) => setHabitCount(h.id, today, n).catch(e => toast.error(errMsg(e)));
  return (
    <section className="sheet p-5" aria-labelledby="habit-title">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="habit-title" className="hand text-xl">Thói quen hôm nay</h2>
        {due.length > 0 && <span className="text-sm text-ink-2 tabular-nums">{doneN}/{due.length} xong</span>}
      </div>
      {due.length ? (
        <ul className="ruled mt-1">{due.map(h => <HabitRow key={h.id} habit={h} count={countOf(counts, h.id, today)} streak={streaks.get(h.id) ?? 0} onSet={set(h)} />)}</ul>
      ) : (
        <p className="mt-3 text-sm text-ink-2">Hôm nay không có thói quen nào theo lịch. <Link href="/habits" className="underline">Thêm thói quen</Link></p>
      )}
    </section>
  );
}

function SleepToday() {
  const { bundle, today } = useData();
  const log = bundle.sleep.find(s => s.date === today) ?? null;
  const [open, setOpen] = useState(false);
  return (
    <section className="sheet p-5" aria-labelledby="sleep-title">
      <h2 id="sleep-title" className="hand text-xl">Giấc ngủ đêm qua</h2>
      {log ? (
        <div className="mt-2 flex items-center justify-between gap-3">
          <div>
            <p className="text-2xl font-semibold tabular-nums">{fmtDuration(log.durationMin)}</p>
            <p className="hint">{log.bedtime} → {log.wakeTime} · chất lượng {log.quality}/5</p>
          </div>
          <button className="btn btn-sm" onClick={() => setOpen(true)}><Pencil size={15} /> Sửa</button>
        </div>
      ) : (
        <div className="mt-2">
          <p className="text-sm text-ink-2">Chưa ghi giấc ngủ cho sáng nay.</p>
          <button className="btn btn-primary mt-3" onClick={() => setOpen(true)}>Ghi giấc ngủ</button>
        </div>
      )}
      <SleepEditor open={open} onClose={() => setOpen(false)} log={log} />
    </section>
  );
}

/** Lời đọc điểm: mô tả nhịp tuần, không phán xét con người. */
function scoreWord(s: number) {
  return s >= 8 ? "Nhịp tuần rất tốt" : s >= 6 ? "Nhịp tuần khá đều" : s >= 4 ? "Đang lấy lại nhịp" : "Một tuần nhiều thử thách";
}

/** Chấm điểm 7 ngày qua theo các tiêu chí của trang Nhìn lại (xem wellbeingScore trong shared/insights.ts). */
function ScoreCard() {
  const { bundle, today } = useData();
  const { score, criteria } = useMemo(() => wellbeingScore(bundle, addDays(today, -6), today, today), [bundle, today]);
  const R = 40;
  return (
    <section className="sheet p-5" aria-labelledby="score-title">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="score-title" className="hand text-xl">Điểm 7 ngày qua</h2>
        <Link href="/insights" className="shrink-0 whitespace-nowrap text-sm text-accent underline">Nhìn lại →</Link>
      </div>
      {score == null ? (
        <p className="mt-2 text-sm text-ink-2">Ghi thêm vài ngày giấc ngủ, cảm xúc hoặc thói quen để có điểm đầu tiên.</p>
      ) : (
        <>
          <div className="mt-3 flex items-center gap-4">
            <div className="relative grid h-24 w-24 shrink-0 place-items-center" role="img" aria-label={`${fmt1(score)} trên 10 điểm`}>
              <svg viewBox="0 0 96 96" className="absolute inset-0 -rotate-90" aria-hidden>
                <circle cx="48" cy="48" r={R} fill="none" stroke="var(--grid)" strokeWidth="7" />
                <circle className="score-ring" cx="48" cy="48" r={R} fill="none" stroke="var(--accent)" strokeWidth="7" strokeLinecap="round" pathLength={1} strokeDasharray="1" style={{ strokeDashoffset: 1 - score / 10 }} />
              </svg>
              {/* Số và "/10" xếp dọc để luôn nằm gọn trong lòng vòng (đường kính trong ≈ 73px) */}
              <span className="flex flex-col items-center leading-none tabular-nums" aria-hidden>
                <span className="hand text-[1.7rem] font-semibold">{fmt1(score)}</span>
                <span className="mt-0.5 text-[11px] text-ink-2">/ 10</span>
              </span>
            </div>
            <div className="min-w-0">
              <p className="font-semibold">{scoreWord(score)}</p>
              <p className="hint">Từ 4 tiêu chí của trang Nhìn lại.</p>
            </div>
          </div>
          <ul className="mt-4 space-y-2">
            {criteria.map(c => (
              <li key={c.id} className="grid grid-cols-[6.5rem_1fr_2.75rem] items-center gap-2 text-sm" title={c.note}>
                <span className="truncate font-medium">{c.label}</span>
                <span className="block h-1.5 overflow-hidden rounded-full bg-grid" aria-hidden>
                  {c.value != null && <span className="score-bar block h-full rounded-full bg-accent" style={{ width: `${Math.round(c.value * 100)}%` }} />}
                </span>
                <span className="text-right tabular-nums text-ink-2">{c.value == null ? "–" : fmt1(toTen(c.value))}</span>
              </li>
            ))}
          </ul>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-ink-2 hover:text-ink">Cách tính điểm</summary>
            <ul className="mt-2 space-y-1.5">
              {criteria.map(c => <li key={c.id} className="hint"><span className="font-medium text-ink">{c.label}</span> ({c.weight}%): {c.note}</li>)}
            </ul>
            <p className="hint mt-2">Tỷ lệ đạt được quy về thang 1–10; tiêu chí chưa đủ dữ liệu không tính vào tổng. Để tự theo dõi, không phải đánh giá sức khỏe.</p>
          </details>
        </>
      )}
    </section>
  );
}

export default function Today() {
  const { bundle, today, user } = useData();
  const days = useMemo(() => rhythmDays(bundle, today, 7), [bundle, today]);
  const hasAny = bundle.journal.length + bundle.sleep.length + bundle.habitLogs.length > 0;
  return (
    <>
      <PageHeader title={formatDateVi(today, { weekday: true })} sub={greeting(user?.displayName ?? null)} />
      <div className="space-y-5">
        <MoodCheckin />
        <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
          <HabitsToday />
          <div className="space-y-5">
            <SleepToday />
            <ScoreCard />
          </div>
        </div>
        <section className="sheet p-5" aria-labelledby="week-title">
          <h2 id="week-title" className="hand text-xl">7 ngày gần đây</h2>
          <p className="hint mb-2">Giờ ngủ ở trên, tâm trạng ở dưới. Cột đứt nét là mục tiêu giờ ngủ.</p>
          {hasAny ? <RhythmChart days={days} goalMin={Math.round(bundle.settings.sleepGoalHours * 60)} /> : <p className="py-6 text-center text-sm text-ink-2">Biểu đồ sẽ xuất hiện sau khi bạn ghi vài ngày đầu tiên.</p>}
        </section>
        <Reflection days={7} />
      </div>
    </>
  );
}
