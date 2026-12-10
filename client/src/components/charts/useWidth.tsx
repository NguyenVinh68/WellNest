import { useEffect, useRef, useState } from "react";

/** Đo bề rộng khung chứa để biểu đồ SVG co giãn đúng (không méo chữ như viewBox scale). */
export function useWidth<T extends HTMLElement>(fallback = 320) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(200, Math.floor(e.contentRect.width))));
    ro.observe(el);
    setWidth(Math.max(200, Math.floor(el.getBoundingClientRect().width)));
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

export function Tip({ x, y, width, lines }: { x: number; y: number; width: number; lines: string[] }) {
  // Lật sang trái khi gần mép phải để không tràn ra ngoài khung
  const flip = x > width - 170;
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-10 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs leading-snug shadow-sm"
      style={{ left: flip ? undefined : x + 10, right: flip ? width - x + 10 : undefined, top: Math.max(0, y) }}
    >
      {lines.map((l, i) => (
        <div key={i} className={i === 0 ? "font-semibold" : "text-ink-2"}>{l}</div>
      ))}
    </div>
  );
}
