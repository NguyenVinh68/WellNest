import { NotebookPen, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { WEEKDAY_SHORT, weekday } from "@shared/dates";
import { moodMeta, MOODS, type JournalEntry, type MoodKey } from "@shared/domain";
import { JournalEditor } from "@/components/editors";
import { EmptyState, PageHeader } from "@/components/ui";
import { useData } from "@/data/DataProvider";
import { cn } from "@/lib/cn";

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").toLowerCase();
const PAGE = 30;

export default function Journal() {
  const { bundle } = useData();
  const [q, setQ] = useState("");
  const [mood, setMood] = useState<MoodKey | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [creating, setCreating] = useState<string | null | undefined>(undefined); // undefined = đóng; null = hôm nay; chuỗi = ngày chỉ định

  // /journal?date=YYYY-MM-DD mở sẵn trình soạn cho ngày đó (dùng từ lịch tâm trạng)
  useEffect(() => {
    const d = new URLSearchParams(window.location.search).get("date");
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) { setCreating(d); window.history.replaceState(null, "", "/journal"); }
  }, []);

  const sorted = useMemo(() => [...bundle.journal].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)), [bundle.journal]);
  const topTags = useMemo(() => {
    const c = new Map<string, number>();
    for (const e of bundle.journal) for (const t of e.tags) c.set(t, (c.get(t) ?? 0) + 1);
    return [...c].sort((a, b) => b[1] - a[1]).slice(0, 12);
  }, [bundle.journal]);
  const filtered = useMemo(() => {
    const needle = fold(q.trim());
    return sorted.filter(e => (!mood || e.mood === mood) && (!tag || e.tags.includes(tag)) && (!needle || fold(`${e.title} ${e.body} ${e.tags.join(" ")}`).includes(needle)));
  }, [sorted, q, mood, tag]);
  const shown = filtered.slice(0, limit);
  const groups = useMemo(() => {
    const g: { month: string; items: JournalEntry[] }[] = [];
    for (const e of shown) {
      const m = e.date.slice(0, 7);
      if (g.at(-1)?.month !== m) g.push({ month: m, items: [] });
      g.at(-1)!.items.push(e);
    }
    return g;
  }, [shown]);
  const filtering = !!(q || mood || tag);

  return (
    <>
      <PageHeader title="Nhật ký" sub={`${bundle.journal.length} mục`}>
        <button className="btn btn-primary" onClick={() => setCreating(null)}><NotebookPen size={17} /> Viết nhật ký</button>
      </PageHeader>

      <div className="sheet mb-4 space-y-3 p-4">
        <div className="relative">
          <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-2" aria-hidden />
          <input type="search" className="input pl-9" placeholder="Tìm trong nhật ký (gõ không dấu cũng được)" value={q} onChange={e => { setQ(e.target.value); setLimit(PAGE); }} aria-label="Tìm trong nhật ký" />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo cảm xúc">
          {MOODS.map(m => <button key={m.key} className="chip" aria-pressed={mood === m.key} onClick={() => { setMood(mood === m.key ? null : m.key); setLimit(PAGE); }}><span aria-hidden>{m.emoji}</span> {m.label}</button>)}
        </div>
        {topTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo nhãn">
            {topTags.map(([t, n]) => <button key={t} className="chip min-h-8 text-sm" aria-pressed={tag === t} onClick={() => { setTag(tag === t ? null : t); setLimit(PAGE); }}>#{t} <span className="text-ink-2">{n}</span></button>)}
          </div>
        )}
      </div>

      {!bundle.journal.length ? (
        <EmptyState title="Trang đầu tiên còn trống" action={<button className="btn btn-primary" onClick={() => setCreating(null)}>Viết nhật ký đầu tiên</button>}>Một vài dòng về hôm nay cũng đủ. Bạn có thể quay lại sửa hoặc thêm ngày cũ bất cứ lúc nào.</EmptyState>
      ) : !filtered.length ? (
        <EmptyState title="Không thấy mục nào khớp" action={filtering ? <button className="btn" onClick={() => { setQ(""); setMood(null); setTag(null); }}>Xóa bộ lọc</button> : undefined}>Thử bỏ bớt bộ lọc hoặc đổi từ khóa.</EmptyState>
      ) : (
        <div className="space-y-6">
          {groups.map(g => (
            <section key={g.month} aria-label={`Tháng ${Number(g.month.slice(5))}/${g.month.slice(0, 4)}`}>
              <h2 className="hand mb-2 text-lg text-ink-2">Tháng {Number(g.month.slice(5))}, {g.month.slice(0, 4)}</h2>
              <ul className="sheet ruled overflow-hidden">
                {g.items.map(e => <Row key={e.id} e={e} onOpen={() => setEditing(e)} />)}
              </ul>
            </section>
          ))}
          {filtered.length > shown.length && <div className="text-center"><button className="btn" onClick={() => setLimit(l => l + PAGE)}>Xem thêm ({filtered.length - shown.length} mục)</button></div>}
        </div>
      )}

      <JournalEditor open={creating !== undefined} onClose={() => setCreating(undefined)} defaultDate={creating ?? undefined} />
      <JournalEditor open={!!editing} onClose={() => setEditing(null)} entry={editing} />
    </>
  );
}

function Row({ e, onOpen }: { e: JournalEntry; onOpen: () => void }) {
  const m = moodMeta(e.mood);
  const textless = !e.title && !e.body;
  return (
    <li>
      <button type="button" onClick={onOpen} className="grid w-full grid-cols-[3.25rem_1fr] gap-3 px-4 py-3 text-left transition-colors hover:bg-accent-soft">
        <span className="text-center leading-tight"><span className="block text-xs text-ink-2">{WEEKDAY_SHORT[weekday(e.date)]}</span><span className="hand block text-2xl">{Number(e.date.slice(8))}</span></span>
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-x-2">
            <span className={cn("hand text-lg", textless && "text-ink-2")}>{e.title || (textless ? "Check-in nhanh" : "Không có tiêu đề")}</span>
            {m && <span className="text-sm text-ink-2"><span aria-hidden>{m.emoji}</span> {m.label}</span>}
          </span>
          {e.body && <span className="mt-0.5 line-clamp-2 block text-[0.95rem] text-ink-2">{e.body}</span>}
          {(e.energy || e.stress || e.tags.length > 0) && (
            <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-2">
              {e.energy && <span>Năng lượng {e.energy}/5</span>}
              {e.stress && <span>Căng thẳng {e.stress}/5</span>}
              {e.tags.map(t => <span key={t} className="rounded-full bg-accent-soft px-2 py-0.5 text-accent">#{t}</span>)}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}
