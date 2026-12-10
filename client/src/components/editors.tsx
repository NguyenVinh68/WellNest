import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { formatDateVi, sleepDurationMin } from "@shared/dates";
import { HABIT_COLORS, HABIT_ICONS, habitInput, journalInput, sleepInput, type Habit, type JournalEntry, type MoodKey, type SleepLog } from "@shared/domain";
import { fmtDuration } from "@shared/format";
import { useData } from "@/data/DataProvider";
import { errMsg } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { HABIT_ICON_LABEL, HabitGlyph } from "@/lib/icons";
import { Modal } from "./Modal";
import { Field, MoodPicker, Rating } from "./ui";

function useConfirmDelete() {
  const [armed, setArmed] = useState(false);
  return { armed, arm: () => setArmed(true), reset: () => setArmed(false) };
}

/* ───── Nhật ký ───── */

export function JournalEditor({ open, onClose, entry, defaultDate, defaultMood }: { open: boolean; onClose: () => void; entry?: JournalEntry | null; defaultDate?: string; defaultMood?: MoodKey | null }) {
  const { today, saveJournal, removeJournal } = useData();
  return (
    <Modal open={open} onClose={onClose} title={entry ? "Sửa nhật ký" : "Viết nhật ký"} wide>
      {open && <JournalForm key={entry?.id ?? "new"} entry={entry ?? null} date={entry?.date ?? defaultDate ?? today} mood={entry?.mood ?? defaultMood ?? null} today={today} onClose={onClose} save={saveJournal} remove={removeJournal} />}
    </Modal>
  );
}

function JournalForm({ entry, date: d0, mood: m0, today, onClose, save, remove }: { entry: JournalEntry | null; date: string; mood: MoodKey | null; today: string; onClose: () => void; save: ReturnType<typeof useData>["saveJournal"]; remove: ReturnType<typeof useData>["removeJournal"] }) {
  const [date, setDate] = useState(d0);
  const [title, setTitle] = useState(entry?.title ?? "");
  const [body, setBody] = useState(entry?.body ?? "");
  const [mood, setMood] = useState<MoodKey | null>(m0);
  const [energy, setEnergy] = useState<number | null>(entry?.energy ?? null);
  const [stress, setStress] = useState<number | null>(entry?.stress ?? null);
  const [tags, setTags] = useState((entry?.tags ?? []).join(", "));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const del = useConfirmDelete();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = journalInput.safeParse({ id: entry?.id, date, kind: entry?.kind ?? "note", title, body, mood, energy, stress, tags: tags.split(/[,;\n]/).map(t => t.trim()).filter(Boolean) });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    try { await save(parsed.data); toast.success(entry ? "Đã cập nhật nhật ký" : "Đã lưu nhật ký"); onClose(); } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  }
  async function del_() {
    if (!entry) return;
    setBusy(true);
    try { await remove(entry.id); toast.success("Đã xóa mục nhật ký"); onClose(); } catch (err) { setError(errMsg(err)); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[11rem_1fr]">
        <Field label="Ngày" htmlFor="j-date" hint={date === today ? "Hôm nay" : formatDateVi(date, { weekday: true })}>
          <input id="j-date" type="date" className="input" value={date} max={today} onChange={e => setDate(e.target.value)} required />
        </Field>
        <Field label="Tiêu đề" htmlFor="j-title">
          <input id="j-title" className="input hand" value={title} maxLength={180} onChange={e => setTitle(e.target.value)} placeholder="Hôm nay thế nào?" autoFocus />
        </Field>
      </div>
      <Field label="Nội dung" htmlFor="j-body">
        <textarea id="j-body" className="textarea hand" value={body} maxLength={5000} onChange={e => setBody(e.target.value)} placeholder="Viết vài dòng cho riêng mình. Không cần dài." />
      </Field>
      <div>
        <div className="label">Cảm xúc</div>
        <MoodPicker value={mood} onChange={setMood} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Rating label="Năng lượng" low="Cạn" high="Tràn đầy" value={energy} onChange={setEnergy} clearable />
        <Rating label="Mức căng thẳng" low="Thư thái" high="Rất cao" value={stress} onChange={setStress} clearable />
      </div>
      <Field label="Nhãn" htmlFor="j-tags" hint="Phân cách bằng dấu phẩy, tối đa 8 nhãn. Ví dụ: công việc, gia đình">
        <input id="j-tags" className="input" value={tags} onChange={e => setTags(e.target.value)} placeholder="công việc, bạn bè" />
      </Field>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
        {entry ? (
          del.armed ? (
            <span className="flex items-center gap-2"><button type="button" className="btn btn-danger btn-sm" onClick={del_} disabled={busy}>Xóa vĩnh viễn</button><button type="button" className="btn btn-ghost btn-sm" onClick={del.reset}>Giữ lại</button></span>
          ) : (
            <button type="button" className="btn btn-ghost btn-danger btn-sm" onClick={del.arm}><Trash2 size={16} /> Xóa</button>
          )
        ) : <span />}
        <div className="flex gap-2">
          <button type="button" className="btn" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Đang lưu…" : entry ? "Lưu thay đổi" : "Lưu nhật ký"}</button>
        </div>
      </div>
    </form>
  );
}

/* ───── Giấc ngủ ───── */

export function SleepEditor({ open, onClose, log, defaultDate }: { open: boolean; onClose: () => void; log?: SleepLog | null; defaultDate?: string }) {
  const { today, saveSleep, removeSleep, bundle } = useData();
  return (
    <Modal open={open} onClose={onClose} title={log ? "Sửa giấc ngủ" : "Ghi giấc ngủ"}>
      {open && <SleepForm key={log?.id ?? defaultDate ?? "new"} log={log ?? null} date={log?.date ?? defaultDate ?? today} today={today} onClose={onClose} save={saveSleep} remove={removeSleep} existingDates={bundle.sleep.map(s => s.date)} />}
    </Modal>
  );
}

function SleepForm({ log, date: d0, today, onClose, save, remove, existingDates }: { log: SleepLog | null; date: string; today: string; onClose: () => void; save: ReturnType<typeof useData>["saveSleep"]; remove: ReturnType<typeof useData>["removeSleep"]; existingDates: string[] }) {
  const [date, setDate] = useState(d0);
  const [bedtime, setBedtime] = useState(log?.bedtime ?? "23:00");
  const [wake, setWake] = useState(log?.wakeTime ?? "06:30");
  const [quality, setQuality] = useState<number | null>(log?.quality ?? 3);
  const [note, setNote] = useState(log?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const del = useConfirmDelete();
  const dur = bedtime && wake && bedtime !== wake ? sleepDurationMin(bedtime, wake) : null;
  const overwrite = !log && existingDates.includes(date);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = sleepInput.safeParse({ date, bedtime, wakeTime: wake, quality: quality ?? 3, note });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    try { await save(parsed.data); toast.success("Đã lưu giấc ngủ"); onClose(); } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Ngày thức dậy" htmlFor="s-date" hint={overwrite ? "Ngày này đã có dữ liệu – lưu sẽ ghi đè." : date === today ? "Hôm nay" : formatDateVi(date, { weekday: true })}>
        <input id="s-date" type="date" className="input" value={date} max={today} onChange={e => setDate(e.target.value)} required disabled={!!log} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Đi ngủ lúc" htmlFor="s-bed"><input id="s-bed" type="time" className="input" value={bedtime} onChange={e => setBedtime(e.target.value)} required /></Field>
        <Field label="Thức dậy lúc" htmlFor="s-wake"><input id="s-wake" type="time" className="input" value={wake} onChange={e => setWake(e.target.value)} required /></Field>
      </div>
      <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm" aria-live="polite">{dur ? <>Tổng thời gian ngủ: <strong>{fmtDuration(dur)}</strong></> : "Nhập giờ đi ngủ và giờ thức dậy"}</p>
      <Rating label="Chất lượng giấc ngủ" low="Tệ" high="Rất tốt" value={quality} onChange={setQuality} />
      <Field label="Ghi chú" htmlFor="s-note"><input id="s-note" className="input" value={note} maxLength={500} onChange={e => setNote(e.target.value)} placeholder="Ví dụ: tỉnh giấc lúc 3 giờ" /></Field>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
        {log ? (
          del.armed ? (
            <span className="flex items-center gap-2"><button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={async () => { setBusy(true); try { await remove(log.date); toast.success("Đã xóa"); onClose(); } catch (err) { setError(errMsg(err)); setBusy(false); } }}>Xóa vĩnh viễn</button><button type="button" className="btn btn-ghost btn-sm" onClick={del.reset}>Giữ lại</button></span>
          ) : (<button type="button" className="btn btn-ghost btn-danger btn-sm" onClick={del.arm}><Trash2 size={16} /> Xóa</button>)
        ) : <span />}
        <div className="flex gap-2"><button type="button" className="btn" onClick={onClose}>Hủy</button><button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Đang lưu…" : "Lưu giấc ngủ"}</button></div>
      </div>
    </form>
  );
}

/* ───── Thói quen ───── */

const DAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

export function HabitEditor({ open, onClose, habit }: { open: boolean; onClose: () => void; habit?: Habit | null }) {
  const { saveHabit } = useData();
  return (
    <Modal open={open} onClose={onClose} title={habit ? "Sửa thói quen" : "Thói quen mới"}>
      {open && <HabitForm key={habit?.id ?? "new"} habit={habit ?? null} onClose={onClose} save={saveHabit} />}
    </Modal>
  );
}

function HabitForm({ habit, onClose, save }: { habit: Habit | null; onClose: () => void; save: ReturnType<typeof useData>["saveHabit"] }) {
  const [name, setName] = useState(habit?.name ?? "");
  const [icon, setIcon] = useState<Habit["icon"]>(habit?.icon ?? "sun");
  const [color, setColor] = useState(habit?.color ?? HABIT_COLORS[0]);
  const [unit, setUnit] = useState(habit?.unit ?? "");
  const [target, setTarget] = useState(String(habit?.target ?? 1));
  const [step, setStep] = useState(String(habit?.step ?? 1));
  const [days, setDays] = useState(habit?.days ?? "1111111");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const counter = Number(target) > 1;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = habitInput.safeParse({ id: habit?.id, name, icon, color, unit, target: Number(target), step: counter ? Number(step) : 1, days });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    try { await save(parsed.data); toast.success(habit ? "Đã cập nhật thói quen" : "Đã thêm thói quen"); onClose(); } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  }
  const toggleDay = (i: number) => setDays(d => d.slice(0, i) + (d[i] === "1" ? "0" : "1") + d.slice(i + 1));

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Tên thói quen" htmlFor="h-name"><input id="h-name" className="input" value={name} maxLength={80} onChange={e => setName(e.target.value)} placeholder="Ví dụ: Kéo giãn 10 phút" autoFocus required /></Field>
      <div>
        <div className="label">Biểu tượng</div>
        <div role="radiogroup" aria-label="Biểu tượng" className="flex flex-wrap gap-1.5">
          {HABIT_ICONS.map(i => (
            <button key={i} type="button" role="radio" aria-checked={icon === i} aria-label={HABIT_ICON_LABEL[i]} title={HABIT_ICON_LABEL[i]} onClick={() => setIcon(i)} className="chip min-h-10 w-10 justify-center px-0"><HabitGlyph icon={i} className="h-[18px] w-[18px]" style={{ color }} /></button>
          ))}
        </div>
      </div>
      <div>
        <div className="label">Màu</div>
        <div role="radiogroup" aria-label="Màu" className="flex flex-wrap gap-2">
          {HABIT_COLORS.map(c => (
            <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} onClick={() => setColor(c)} className={cn("h-8 w-8 rounded-full border-2 transition-transform", color === c ? "scale-110 border-ink" : "border-transparent")} style={{ background: c }} />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Mục tiêu/ngày" htmlFor="h-target" hint="1 = chỉ cần tick"><input id="h-target" type="number" min={1} max={1000} className="input" value={target} onChange={e => setTarget(e.target.value)} /></Field>
        <Field label="Đơn vị" htmlFor="h-unit"><input id="h-unit" className="input" value={unit} maxLength={24} onChange={e => setUnit(e.target.value)} placeholder="cốc, phút…" /></Field>
        <Field label="Mỗi lần bấm +" htmlFor="h-step"><input id="h-step" type="number" min={1} max={1000} className="input" value={counter ? step : "1"} disabled={!counter} onChange={e => setStep(e.target.value)} /></Field>
      </div>
      <div>
        <div className="label">Lặp lại vào</div>
        <div className="flex flex-wrap items-center gap-1.5">
          {DAY_LABELS.map((l, i) => <button key={l} type="button" aria-pressed={days[i] === "1"} onClick={() => toggleDay(i)} className="chip min-h-9 w-11 justify-center px-0">{l}</button>)}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDays("1111111")}>Mỗi ngày</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDays("0111110")}>Ngày làm việc</button>
        </div>
        <p className="hint mt-1">Ngày ngoài lịch không làm đứt chuỗi.</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <button type="button" className="btn" onClick={onClose}>Hủy</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Đang lưu…" : habit ? "Lưu thay đổi" : "Thêm thói quen"}</button>
      </div>
    </form>
  );
}
