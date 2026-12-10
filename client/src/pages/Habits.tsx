import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { addDays, addMonths, startOfMonth, startOfWeek } from "@shared/dates";
import type { Habit } from "@shared/domain";
import { fmtPct } from "@shared/format";
import { bucketRates, habitStats, type Bucket } from "@shared/insights";
import { HabitHeatmap } from "@/components/charts/HabitHeatmap";
import { TrendBars } from "@/components/charts/TrendBars";
import { HabitEditor } from "@/components/editors";
import { Modal } from "@/components/Modal";
import { EmptyState, PageHeader, Segmented } from "@/components/ui";
import { useData } from "@/data/DataProvider";
import { useDerived } from "@/data/useDerived";
import { errMsg } from "@/lib/errors";
import { HabitGlyph } from "@/lib/icons";

const DAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const scheduleText = (h: Habit) => (h.days === "1111111" ? "Mỗi ngày" : h.days === "0111110" ? "Ngày làm việc" : DAY_LABELS.filter((_, i) => h.days[i] === "1").join(", "));

export default function Habits() {
  const { bundle, today, archiveHabit, removeHabit } = useData();
  const { counts } = useDerived(bundle);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<Habit | null>(null);
  const [trendHabit, setTrendHabit] = useState<string>("all");
  const [trendBy, setTrendBy] = useState<"week" | "month">("month");

  const stats = useMemo(() => habitStats(bundle, addDays(today, -29), today, today), [bundle, today]);
  const archived = bundle.habits.filter(h => h.archived);

  const buckets = useMemo<(Bucket & { caption: string })[]>(() => {
    if (trendBy === "week") {
      const first = startOfWeek(today, bundle.settings.weekStartsOn);
      return Array.from({ length: 12 }, (_, i) => { const from = addDays(first, -(11 - i) * 7); const to = addDays(from, 6); return { key: from, label: from.slice(8) + "/" + from.slice(5, 7), from, to, caption: `Tuần từ ${Number(from.slice(8))}/${Number(from.slice(5, 7))}` }; });
    }
    const cur = startOfMonth(today);
    return Array.from({ length: 12 }, (_, i) => { const from = addMonths(cur, -(11 - i)); const to = addDays(addMonths(from, 1), -1); return { key: from, label: `T${Number(from.slice(5, 7))}`, from, to, caption: `Tháng ${Number(from.slice(5, 7))}/${from.slice(0, 4)}` }; });
  }, [today, trendBy, bundle.settings.weekStartsOn]);
  const rates = useMemo(() => bucketRates(bundle, trendHabit === "all" ? null : trendHabit, buckets, today), [bundle, trendHabit, buckets, today]);
  const trend = buckets.map((b, i) => ({ key: b.key, label: b.label, caption: b.caption, value: rates[i] }));

  async function doRemove() {
    if (!removing) return;
    try { await removeHabit(removing.id); toast.success("Đã xóa thói quen và lịch sử của nó"); setRemoving(null); } catch (e) { toast.error(errMsg(e)); }
  }

  return (
    <>
      <PageHeader title="Thói quen" sub="Tự đặt mục tiêu, lịch lặp và theo dõi chuỗi ngày">
        <button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={17} /> Thói quen mới</button>
      </PageHeader>

      {!stats.length ? (
        <EmptyState title="Chưa có thói quen nào" action={<button className="btn btn-primary" onClick={() => setCreating(true)}>Tạo thói quen đầu tiên</button>}>Hãy bắt đầu từ một việc rất nhỏ, ví dụ uống nước hoặc đi bộ 10 phút.</EmptyState>
      ) : (
        <div className="space-y-5">
          {stats.map(s => (
            <section key={s.habit.id} className="sheet p-5" aria-label={s.habit.name}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${s.habit.color} 16%, var(--surface))`, color: s.habit.color }}><HabitGlyph icon={s.habit.icon} className="h-5 w-5" /></span>
                  <div className="min-w-0"><h2 className="text-lg font-semibold leading-tight">{s.habit.name}</h2><p className="hint">{s.habit.target > 1 ? `${s.habit.target} ${s.habit.unit}/ngày` : "Tick mỗi ngày"} · {scheduleText(s.habit)}</p></div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setEditing(s.habit)} aria-label={`Sửa ${s.habit.name}`}><Pencil size={16} /></button>
                  <button className="btn btn-ghost btn-icon btn-sm" onClick={() => archiveHabit(s.habit.id, true).then(() => toast.success("Đã lưu trữ – lịch sử vẫn được giữ"), e => toast.error(errMsg(e)))} aria-label={`Lưu trữ ${s.habit.name}`} title="Lưu trữ"><Archive size={16} /></button>
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                <div><dt className="text-ink-2">Chuỗi hiện tại</dt><dd className="text-xl font-semibold tabular-nums">{s.current} <span className="text-sm font-normal text-ink-2">ngày</span></dd></div>
                <div><dt className="text-ink-2">Dài nhất</dt><dd className="text-xl font-semibold tabular-nums">{s.best} <span className="text-sm font-normal text-ink-2">ngày</span></dd></div>
                <div><dt className="text-ink-2">30 ngày qua</dt><dd className="text-xl font-semibold tabular-nums">{s.rate != null ? fmtPct(s.rate) : "–"}</dd></div>
              </dl>
              <div className="mt-4 overflow-x-auto"><HabitHeatmap habit={s.habit} counts={counts} today={today} weekStartsOn={bundle.settings.weekStartsOn} /></div>
            </section>
          ))}

          <section className="sheet p-5" aria-labelledby="trend-title">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="trend-title" className="hand text-xl">Xu hướng hoàn thành</h2>
              <div className="flex flex-wrap items-center gap-2">
                <select className="select !w-auto" value={trendHabit} onChange={e => setTrendHabit(e.target.value)} aria-label="Thói quen">
                  <option value="all">Tất cả thói quen</option>
                  {bundle.habits.filter(h => !h.archived).map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
                </select>
                <Segmented label="Gom theo" value={trendBy} onChange={setTrendBy} options={[{ value: "week", label: "12 tuần" }, { value: "month", label: "12 tháng" }]} />
              </div>
            </div>
            <p className="hint mb-2">Tính trên các ngày theo lịch, từ lần check-in đầu tiên của từng thói quen.</p>
            <TrendBars points={trend} ariaLabel="Tỷ lệ hoàn thành thói quen theo thời gian" />
          </section>
        </div>
      )}

      {archived.length > 0 && (
        <details className="sheet mt-5 p-4">
          <summary className="cursor-pointer font-medium">Đã lưu trữ ({archived.length})</summary>
          <ul className="ruled mt-2">
            {archived.map(h => (
              <li key={h.id} className="flex items-center justify-between gap-2 py-2">
                <span className="flex items-center gap-2"><HabitGlyph icon={h.icon} className="h-4 w-4" style={{ color: h.color }} /> {h.name}</span>
                <span className="flex gap-1">
                  <button className="btn btn-sm" onClick={() => archiveHabit(h.id, false).catch(e => toast.error(errMsg(e)))}><ArchiveRestore size={15} /> Khôi phục</button>
                  <button className="btn btn-sm btn-danger" onClick={() => setRemoving(h)} aria-label={`Xóa ${h.name}`}><Trash2 size={15} /></button>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <HabitEditor open={creating} onClose={() => setCreating(false)} />
      <HabitEditor open={!!editing} onClose={() => setEditing(null)} habit={editing} />
      <Modal open={!!removing} onClose={() => setRemoving(null)} title="Xóa thói quen?" footer={<><button className="btn" onClick={() => setRemoving(null)}>Giữ lại</button><button className="btn btn-danger" onClick={doRemove}>Xóa vĩnh viễn</button></>}>
        <p>“{removing?.name}” và toàn bộ lịch sử check-in sẽ bị xóa, không khôi phục được. Nếu chỉ muốn ngừng theo dõi, hãy dùng Lưu trữ.</p>
      </Modal>
    </>
  );
}
