import { useState } from "react";
import { formatDayMonth, WEEKDAY_SHORT, weekday } from "@shared/dates";
import { moodMeta, type MoodKey } from "@shared/domain";
import { fmt1, fmtDuration } from "@shared/format";
import { Tip, useWidth } from "./useWidth";

export type RhythmDay = { date: string; sleepMin: number | null; quality: number | null; mood: number | null; moodKey: MoodKey | null };

/** Điểm tâm trạng (1–5) → bước màu 1–5 của thang xanh dương thứ tự. */
export const moodStep = (score: number) => Math.min(5, Math.max(1, Math.round(score)));

/**
 * Nhịp tuần/tháng: hai bảng riêng chung trục ngày (KHÔNG dùng hai trục Y trên cùng một biểu đồ):
 *  trên – giờ ngủ (cột mảnh) và đường mục tiêu; dưới – tâm trạng mỗi ngày (ô màu + biểu tượng cảm xúc).
 */
export function RhythmChart({ days, goalMin }: { days: RhythmDay[]; goalMin: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const n = days.length;
  const m = { l: 34, r: 8, t: 14, b: 22 };
  const sleepH = 128;
  const gap = 14;
  const moodH = n <= 14 ? 34 : 18;
  const innerW = width - m.l - m.r;
  const step = innerW / n;
  const bw = Math.max(4, Math.min(22, step * 0.58));
  const maxMin = Math.max(goalMin + 60, ...days.map(d => d.sleepMin ?? 0));
  const yMax = Math.ceil(maxMin / 120) * 120;
  const y = (min: number) => m.t + sleepH - (min / yMax) * sleepH;
  const cx = (i: number) => m.l + step * i + step / 2;
  const moodTop = m.t + sleepH + gap;
  const totalH = moodTop + moodH + m.b;
  const ticks = Array.from({ length: yMax / 120 + 1 }, (_, i) => i * 120);
  const every = Math.max(1, Math.ceil(44 / step));
  const showEmoji = n <= 14 && step >= 26;

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((e.clientX - r.left - m.l) / step);
    setHover(i >= 0 && i < n ? i : null);
  };
  const d = hover != null ? days[hover] : null;
  const label = (day: RhythmDay) => `${WEEKDAY_SHORT[weekday(day.date)]} ${formatDayMonth(day.date)}`;

  return (
    <div ref={ref} className="relative" onPointerLeave={() => setHover(null)}>
      <svg width={width} height={totalH} role="img" aria-label={`Giờ ngủ và tâm trạng ${n} ngày gần đây`} onPointerMove={onMove} className="block touch-pan-y">
        {/* lưới + trục Y (giờ) */}
        {ticks.map(t => (
          <g key={t}>
            <line x1={m.l} x2={width - m.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
            <text x={m.l - 6} y={y(t) + 4} textAnchor="end" className="fill-ink-2" fontSize={11}>{t / 60}h</text>
          </g>
        ))}
        {/* mục tiêu */}
        <line x1={m.l} x2={width - m.r} y1={y(goalMin)} y2={y(goalMin)} stroke="var(--ink-2)" strokeWidth={1.5} strokeDasharray="5 4" />
        <text x={width - m.r} y={y(goalMin) - 5} textAnchor="end" className="fill-ink-2" fontSize={11}>Mục tiêu {fmt1(goalMin / 60)}h</text>

        {days.map((day, i) => {
          const active = hover === i;
          return (
            <g key={day.date}>
              {active && <rect x={m.l + step * i} y={m.t} width={step} height={sleepH + gap + moodH} fill="var(--accent-soft)" opacity={0.7} />}
              {day.sleepMin != null ? (
                // Đầu cột bo 4px, chân cột phẳng trên đường nền
                <path d={`M${cx(i) - bw / 2},${y(0)} V${y(day.sleepMin) + 4} q0,-4 4,-4 h${bw - 8} q4,0 4,4 V${y(0)} Z`} fill="var(--accent)" />
              ) : (
                <line x1={cx(i) - 3} x2={cx(i) + 3} y1={y(0) - 2} y2={y(0) - 2} stroke="var(--ink-2)" strokeWidth={1.5} opacity={0.6} />
              )}
              {/* tâm trạng */}
              {day.mood != null ? (
                <g>
                  <rect x={cx(i) - Math.min(bw, step - 4) / 2 - (showEmoji ? 4 : 0)} y={moodTop} width={Math.min(bw, step - 4) + (showEmoji ? 8 : 0)} height={moodH} rx={5} style={{ fill: `var(--mood-${moodStep(day.mood)})` }} />
                  {showEmoji && <text x={cx(i)} y={moodTop + moodH / 2 + 5} textAnchor="middle" fontSize={16}>{moodMeta(day.moodKey)?.emoji ?? ""}</text>}
                </g>
              ) : (
                <rect x={cx(i) - Math.min(bw, step - 4) / 2} y={moodTop} width={Math.min(bw, step - 4)} height={moodH} rx={5} fill="none" stroke="var(--line)" strokeDasharray="3 3" />
              )}
              {(n - 1 - i) % every === 0 && (
                <text x={cx(i)} y={totalH - 6} textAnchor="middle" className="fill-ink-2" fontSize={11}>{n <= 8 ? WEEKDAY_SHORT[weekday(day.date)] : formatDayMonth(day.date)}</text>
              )}
            </g>
          );
        })}
        <text x={m.l - 6} y={moodTop + moodH / 2 + 4} textAnchor="end" className="fill-ink-2" fontSize={11}>😊</text>
      </svg>
      {d && hover != null && (
        <Tip
          x={cx(hover)} y={m.t} width={width}
          lines={[
            label(d),
            d.sleepMin != null ? `Ngủ ${fmtDuration(d.sleepMin)}${d.quality ? ` · chất lượng ${d.quality}/5` : ""}` : "Chưa ghi giấc ngủ",
            d.mood != null ? `Tâm trạng: ${moodMeta(d.moodKey)?.label ?? fmt1(d.mood)} (${fmt1(d.mood)}/5)` : "Chưa ghi tâm trạng",
          ]}
        />
      )}
      <table className="sr-only">
        <caption>Giờ ngủ và tâm trạng theo ngày</caption>
        <thead><tr><th>Ngày</th><th>Giờ ngủ</th><th>Tâm trạng</th></tr></thead>
        <tbody>{days.map(x => <tr key={x.date}><td>{x.date}</td><td>{x.sleepMin != null ? fmtDuration(x.sleepMin) : "chưa ghi"}</td><td>{x.mood != null ? `${fmt1(x.mood)}/5` : "chưa ghi"}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
