import type { CSSProperties, ReactNode } from "react";
import { MOODS, type MoodKey } from "@shared/domain";
import { cn } from "@/lib/cn";

export function Field({ label, hint, error, htmlFor, children }: { label: string; hint?: string; error?: string | null; htmlFor?: string; children: ReactNode }) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && !error && <p className="hint mt-1">{hint}</p>}
      {error && <p className="error mt-1" role="alert">{error}</p>}
    </div>
  );
}

export function MoodPicker({ value, onChange, size = "md" }: { value: MoodKey | null; onChange: (m: MoodKey | null) => void; size?: "md" | "lg" }) {
  return (
    <div role="radiogroup" aria-label="Cảm xúc" className="flex flex-wrap gap-2">
      {MOODS.map(m => (
        <button key={m.key} type="button" role="radio" aria-checked={value === m.key} className={cn("chip", size === "lg" && "min-h-11 px-4 text-base")} onClick={() => onChange(value === m.key ? null : m.key)}>
          <span aria-hidden className={size === "lg" ? "text-xl" : "text-base"}>{m.emoji}</span>
          {m.label}
        </button>
      ))}
    </div>
  );
}

/** Chọn 1–5 (năng lượng, căng thẳng, chất lượng giấc ngủ). Bấm lại số đang chọn để bỏ chọn nếu `clearable`. */
export function Rating({ value, onChange, label, low, high, clearable }: { value: number | null; onChange: (v: number | null) => void; label: string; low: string; high: string; clearable?: boolean }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div role="radiogroup" aria-label={label} className="flex items-center gap-1.5">
        <span className="hint w-14 shrink-0 text-right">{low}</span>
        {[1, 2, 3, 4, 5].map(n => (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n}/5`} className="chip min-h-10 w-10 justify-center px-0 font-medium" onClick={() => onChange(clearable && value === n ? null : n)}>{n}</button>
        ))}
        <span className="hint w-14 shrink-0">{high}</span>
      </div>
    </div>
  );
}

export function Segmented<T extends string | number>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl border border-line bg-surface p-0.5">
      {options.map(o => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)} className={cn("min-h-9 rounded-[10px] px-3 text-sm font-medium transition-colors", value === o.value ? "bg-accent text-accent-ink" : "text-ink-2 hover:text-ink")}>{o.label}</button>
      ))}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line px-5 py-8 text-center">
      <p className="hand text-lg">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-ink-2">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-sm text-ink-2">{label}</div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      {note && <div className="hint">{note}</div>}
    </div>
  );
}

export function PageHeader({ title, children, sub }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        {/* Text reveal từng chữ + nét bút dạ vẽ dưới + ngôi sao lơ lửng. aria-label giữ tiêu đề nguyên vẹn cho trình đọc màn hình. */}
        <div className="relative isolate inline-block">
          <h1 className="hand text-3xl leading-tight" aria-label={title}>
            {title.split(" ").map((w, i, all) => (
              <span key={i} aria-hidden>
                <span className="tr-word"><span style={{ "--i": i } as CSSProperties}>{w}</span></span>{i < all.length - 1 ? " " : ""}
              </span>
            ))}
          </h1>
          <svg className="ink-underline" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden><path pathLength={1} d="M3 8 C 40 3, 85 11, 128 6 S 182 4, 197 7" /></svg>
          <svg className="doodle doodle-star" viewBox="0 0 24 24" aria-hidden><path d="M12 2.5l2.6 6.2 6.7.6-5.1 4.4 1.6 6.6L12 16.8l-5.8 3.5 1.6-6.6L2.7 9.3l6.7-.6z" fill="var(--hl)" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>
        </div>
        {sub && <p className="mt-1 text-ink-2">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

/** Markdown tối giản cho bản nhìn lại: **đậm**, _nghiêng_, gạch đầu dòng. Chỉ dựng phần tử React nên không có đường XSS. */
export function MiniMarkdown({ text }: { text: string }) {
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).map((p, i) =>
      p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : p.startsWith("_") && p.endsWith("_") && p.length > 2 ? <em key={i} className="text-ink-2">{p.slice(1, -1)}</em> : <span key={i}>{p}</span>,
    );
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => { if (list.length) { blocks.push(<ul key={blocks.length} className="my-1 list-disc space-y-1 pl-5">{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>); list = []; } };
  for (const line of text.split("\n")) {
    if (/^\s*[-•]\s+/.test(line)) list.push(line.replace(/^\s*[-•]\s+/, ""));
    else { flush(); if (line.trim()) blocks.push(<p key={blocks.length} className="mt-3 first:mt-0">{inline(line)}</p>); }
  }
  flush();
  return <div className="text-[0.95rem] leading-relaxed">{blocks}</div>;
}
