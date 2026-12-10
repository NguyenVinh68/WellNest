import { Moon, Pencil } from "lucide-react";
import { useMemo, useState } from "react";
import { addDays, formatDateVi } from "@shared/dates";
import type { SleepLog } from "@shared/domain";
import { fmt1, fmtDuration, fmtPct } from "@shared/format";
import { sleepSummary } from "@shared/insights";
import { RhythmChart } from "@/components/charts/RhythmChart";
import { SleepEditor } from "@/components/editors";
import { EmptyState, PageHeader, Segmented, Stat } from "@/components/ui";
import { useData } from "@/data/DataProvider";
import { rhythmDays } from "@/data/useDerived";

export default function Sleep() {
  const { bundle, today } = useData();
  const [range, setRange] = useState<7 | 30 | 90>(30);
  const [editing, setEditing] = useState<SleepLog | null>(null);
  const [creating, setCreating] = useState(false);
  const goalMin = Math.round(bundle.settings.sleepGoalHours * 60);
  const from = addDays(today, -(range - 1));
  const s = useMemo(() => sleepSummary(bundle.sleep, from, today, goalMin), [bundle.sleep, from, today, goalMin]);
  const days = useMemo(() => rhythmDays(bundle, today, range), [bundle, today, range]);
  const list = useMemo(() => [...bundle.sleep].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60), [bundle.sleep]);
  const sd = s.bedtimeSdMin != null ? Math.round(s.bedtimeSdMin) : null;

  return (
    <>
      <PageHeader title="Giấc ngủ" sub={`Mục tiêu ${fmt1(bundle.settings.sleepGoalHours)} giờ mỗi đêm`}>
        <Segmented label="Khoảng thời gian" value={range} onChange={setRange} options={[{ value: 7, label: "7 ngày" }, { value: 30, label: "30 ngày" }, { value: 90, label: "90 ngày" }]} />
        <button className="btn btn-primary" onClick={() => setCreating(true)}><Moon size={17} /> Ghi giấc ngủ</button>
      </PageHeader>

      {!bundle.sleep.length ? (
        <EmptyState title="Chưa có đêm ngủ nào" action={<button className="btn btn-primary" onClick={() => setCreating(true)}>Ghi đêm đầu tiên</button>}>Chỉ cần giờ đi ngủ và giờ thức dậy, WellNest sẽ tự tính thời lượng và theo dõi độ đều đặn. Bạn cũng có thể bổ sung các đêm trước.</EmptyState>
      ) : (
        <div className="space-y-5">
          <section className="sheet grid grid-cols-2 gap-5 p-5 sm:grid-cols-4" aria-label="Tóm tắt giấc ngủ">
            <Stat label="Trung bình" value={s.avgMin != null ? fmtDuration(s.avgMin) : "–"} note={`${s.nights} đêm đã ghi`} />
            <Stat label="Đạt mục tiêu" value={s.goalHitRate != null ? fmtPct(s.goalHitRate) : "–"} note="số đêm ngủ đủ" />
            <Stat label="Giờ đi ngủ" value={s.avgBedtime ?? "–"} note={sd != null ? `lệch ±${sd} phút` : "cần thêm dữ liệu"} />
            <Stat label="Thiếu so với mục tiêu" value={s.nights ? fmtDuration(s.debtMin) : "–"} note="cộng dồn trong kỳ" />
          </section>
          <section className="sheet p-5">
            <h2 className="hand text-xl">Giờ ngủ và tâm trạng</h2>
            <p className="hint mb-2">Ngày chưa ghi hiển thị bằng dấu gạch hoặc ô đứt nét.</p>
            <RhythmChart days={days} goalMin={goalMin} />
          </section>
          <section className="sheet" aria-label="Danh sách giấc ngủ">
            <ul className="ruled">
              {list.map(l => (
                <li key={l.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="font-medium">{formatDateVi(l.date, { weekday: true })}</p>
                    <p className="hint">{l.bedtime} → {l.wakeTime} · chất lượng {l.quality}/5{l.note ? ` · ${l.note}` : ""}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-semibold tabular-nums">{fmtDuration(l.durationMin)}</span>
                    <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setEditing(l)} aria-label={`Sửa giấc ngủ ngày ${l.date}`}><Pencil size={16} /></button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
      <SleepEditor open={creating} onClose={() => setCreating(false)} />
      <SleepEditor open={!!editing} onClose={() => setEditing(null)} log={editing} />
    </>
  );
}
