import { useState } from "react";
import { fmtPct } from "@shared/format";
import { Tip, useWidth } from "./useWidth";

export type TrendPoint = { key: string; label: string; value: number | null; caption: string };

/** Cột mảnh theo tháng/ngày: tỷ lệ hoàn thành 0–100%. */
export function TrendBars({ points, ariaLabel }: { points: TrendPoint[]; ariaLabel: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const m = { l: 34, r: 6, t: 10, b: 22 };
  const h = 120;
  const innerW = width - m.l - m.r;
  const step = innerW / points.length;
  const bw = Math.max(6, Math.min(26, step * 0.55));
  const y = (v: number) => m.t + h - v * h;
  const cx = (i: number) => m.l + step * i + step / 2;
  const every = Math.max(1, Math.ceil(30 / step));
  return (
    <div ref={ref} className="relative" onPointerLeave={() => setHover(null)}>
      <svg width={width} height={m.t + h + m.b} role="img" aria-label={ariaLabel} onPointerMove={e => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.floor((e.clientX - r.left - m.l) / step); setHover(i >= 0 && i < points.length ? i : null); }} className="block">
        {[0, 0.5, 1].map(t => (
          <g key={t}>
            <line x1={m.l} x2={width - m.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
            <text x={m.l - 6} y={y(t) + 4} textAnchor="end" className="fill-ink-2" fontSize={11}>{t * 100}%</text>
          </g>
        ))}
        {points.map((p, i) => (
          <g key={p.key}>
            {hover === i && <rect x={m.l + step * i} y={m.t} width={step} height={h} fill="var(--accent-soft)" opacity={0.7} />}
            {p.value != null && p.value > 0 && <path d={`M${cx(i) - bw / 2},${y(0)} V${y(p.value) + 4} q0,-4 4,-4 h${bw - 8} q4,0 4,4 V${y(0)} Z`} fill="var(--accent)" />}
            {p.value === 0 && <line x1={cx(i) - 3} x2={cx(i) + 3} y1={y(0) - 1.5} y2={y(0) - 1.5} stroke="var(--ink-2)" strokeWidth={2} />}
            {i % every === 0 && <text x={cx(i)} y={m.t + h + 15} textAnchor="middle" className="fill-ink-2" fontSize={11}>{p.label}</text>}
          </g>
        ))}
      </svg>
      {hover != null && <Tip x={cx(hover)} y={m.t} width={width} lines={[points[hover].caption, points[hover].value != null ? `Hoàn thành ${fmtPct(points[hover].value!)}` : "Chưa có dữ liệu"]} />}
    </div>
  );
}
