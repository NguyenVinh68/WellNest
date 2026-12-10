/** Thanh ngang đơn giản (một chuỗi dữ liệu → một màu, nhãn trực tiếp, không cần chú giải). */
export function BarRows({ rows, max, format }: { rows: { label: string; value: number | null; note?: string }[]; max: number; format: (v: number) => string }) {
  return (
    <ul className="space-y-1.5">
      {rows.map(r => (
        <li key={r.label} className="grid grid-cols-[7rem_1fr_auto] items-center gap-2 text-sm">
          <span className="truncate text-ink-2">{r.label}</span>
          <span className="h-2.5 rounded-full bg-grid" aria-hidden>
            {r.value != null && r.value > 0 && <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (r.value / max) * 100)}%` }} />}
          </span>
          <span className="w-16 text-right tabular-nums">{r.value != null ? format(r.value) : <span className="text-ink-2">–</span>}</span>
        </li>
      ))}
    </ul>
  );
}
