import type { CSSProperties } from "react";
import { formatDateVi } from "@shared/dates";
import { moodMeta } from "@shared/domain";
import { fmt1, fmtDuration } from "@shared/format";
import { moodStep, type RhythmDay } from "@/components/charts/RhythmChart";
import { useWidth } from "@/components/charts/useWidth";

/**
 * "Câu chuyện của bạn" ở trang Nhìn lại: các ngày có ghi tâm trạng được nối thành một sợi chỉ mực,
 * vẽ ra khi tờ giấy cuộn tới (lớp .rv-in do useScrollReveal gắn), kèm ba nhịp kể: mở đầu → bước ngoặt → gần đây.
 * Bước ngoặt được khoanh bằng bút đỏ trên sợi chỉ.
 */

/** Một ngày có điểm tâm trạng, kèm vị trí của nó trong mảng `days` gốc (để biết khoảng cách thời gian). */
export type MoodPoint = { index: number; day: RhythmDay; score: number };

/**
 * Chọn "bước ngoặt" của câu chuyện: ngày đáng kể nhất trong quãng thời gian.
 * `points` đã lọc chỉ còn ngày có tâm trạng, theo thứ tự thời gian (ít nhất 3 phần tử).
 * Trả về một phần tử của `points`, hoặc null nếu không có ngày nào đủ nổi bật để gọi là bước ngoặt.
 */
export function pickTurningPoint(points: MoodPoint[]): MoodPoint | null {
  // TODO(human): chọn ngày bước ngoặt từ `points`.
  void points;
  return null;
}

const v = (o: Record<string, string | number>) => o as CSSProperties;

function dayLabel(d: RhythmDay) {
  return formatDateVi(d.date, { weekday: true });
}

function moodWord(d: RhythmDay, score: number) {
  const m = moodMeta(d.moodKey);
  return m ? `${m.emoji} ${m.label.toLowerCase()}` : `${fmt1(score)}/5`;
}

export function StoryThread({ days, range }: { days: RhythmDay[]; range: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const points: MoodPoint[] = days.flatMap((day, index) => (day.mood != null ? [{ index, day, score: day.mood }] : []));
  if (points.length < 3) {
    return (
      <section className="sheet p-5" aria-labelledby="thread-title">
        <h2 id="thread-title" className="hand text-xl">Câu chuyện {range} ngày</h2>
        <p className="mt-2 text-sm text-ink-2">Câu chuyện cần ít nhất 3 ngày có ghi cảm xúc. Hiện mới có {points.length} ngày trong quãng này.</p>
      </section>
    );
  }

  const turn = pickTurningPoint(points);
  const first = points[0];
  const last = points[points.length - 1];
  const avg = points.reduce((s, p) => s + p.score, 0) / points.length;

  // Hình học: trục x theo ngày (kể cả ngày trống, để khoảng lặng hiện ra như khoảng trống trên sợi chỉ), y theo điểm 1–5.
  const h = 150;
  const m = { l: 10, r: 10, t: 22, b: 16 };
  const n = days.length;
  const x = (i: number) => m.l + (n === 1 ? 0 : (i / (n - 1)) * (width - m.l - m.r));
  const y = (s: number) => m.t + ((5 - s) / 4) * (h - m.t - m.b);
  // Đường cong mềm qua các điểm (Catmull-Rom → Bézier), để sợi chỉ trông như nét bút chứ không phải đồ thị gãy khúc.
  const pts = points.map(p => [x(p.index), y(p.score)] as const);
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[Math.max(0, i - 1)];
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const [x3, y3] = pts[Math.min(pts.length - 1, i + 2)];
    d += ` C${x1 + (x2 - x0) / 6},${y1 + (y2 - y0) / 6} ${x2 - (x3 - x1) / 6},${y2 - (y3 - y1) / 6} ${x2},${y2}`;
  }

  const prevOfTurn = turn ? points[points.indexOf(turn) - 1] : undefined;
  const turnText = turn
    ? `${dayLabel(turn.day)}: ${prevOfTurn ? `tâm trạng ${turn.score > prevOfTurn.score ? "lên" : turn.score < prevOfTurn.score ? "xuống" : "giữ"} từ ${fmt1(prevOfTurn.score)} ${turn.score === prevOfTurn.score ? "ở" : "thành"} ${fmt1(turn.score)}/5` : `bạn thấy ${moodWord(turn.day, turn.score)}`}.${turn.day.sleepMin != null ? ` Giấc ngủ ghi cho ngày này: ${fmtDuration(turn.day.sleepMin)}.` : ""}`
    : null;

  return (
    <section className="sheet thread p-5" aria-labelledby="thread-title">
      <h2 id="thread-title" className="hand text-xl">Câu chuyện {range} ngày</h2>
      <p className="hint">Mỗi chấm là một ngày có ghi cảm xúc, càng cao càng tích cực. Hai chấm cách xa nhau nghĩa là giữa chúng có ngày chưa ghi.</p>

      <div ref={ref} className="relative mt-3" aria-hidden>
        <svg width={width} height={h} className="block overflow-visible">
          {[1, 3, 5].map(s => <line key={s} x1={m.l} x2={width - m.r} y1={y(s)} y2={y(s)} stroke="var(--grid)" strokeDasharray="3 5" />)}
          <path className="thread-path" pathLength={1} d={d} />
          {points.map(p => (
            <circle key={p.index} className="thread-dot" cx={x(p.index)} cy={y(p.score)} r={p === turn ? 6 : 4.5}
              fill={`var(--mood-${moodStep(p.score)})`} stroke="var(--accent)" strokeWidth={1.5}
              style={v({ "--d": `${(p.index / Math.max(1, n - 1)) * 1400 + 200}ms` })} />
          ))}
          {turn && (
            <g className="thread-turn" style={v({ "--d": `${(turn.index / Math.max(1, n - 1)) * 1400 + 500}ms` })}>
              <ellipse pathLength={1} cx={x(turn.index)} cy={y(turn.score)} rx={16} ry={13} />
            </g>
          )}
        </svg>
      </div>

      <ol className="thread-beats mt-4 grid gap-3 md:grid-cols-3">
        <li style={v({ "--d": "300ms" })}>
          <span className="hand text-accent">Mở đầu</span>
          <p>{dayLabel(first.day)}, bạn thấy {moodWord(first.day, first.score)}.</p>
        </li>
        <li style={v({ "--d": "900ms" })}>
          <span className="hand text-margin">Bước ngoặt</span>
          <p>{turnText ?? "Chưa có ngày nào đổi khác hẳn: một quãng khá đều."}</p>
        </li>
        <li style={v({ "--d": "1500ms" })}>
          <span className="hand text-accent">Gần đây</span>
          <p>{dayLabel(last.day)}: {moodWord(last.day, last.score)}. Trung bình cả quãng {fmt1(avg)}/5 trên {points.length} ngày.</p>
        </li>
      </ol>
      <p className="hint mt-3">Đây là cách đọc lại dữ liệu của bạn, không giải thích nguyên nhân.</p>
    </section>
  );
}
