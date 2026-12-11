import { useEffect, useLayoutEffect, useState, type RefObject } from "react";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Tiến độ cuộn của một "đường ray" kể chuyện (phần tử cao nhiều màn hình chứa khung sticky).
 * Mỗi khung hình đặt lên `track`:
 *   --p      tiến độ toàn bộ 0→1
 *   ...      các biến do `vars(p)` trả về (trang tự quyết: độ đêm, góc mặt trời…)
 * và lên từng cảnh `[data-scene]` biến --q (tiến độ riêng của cảnh đó, 0→1).
 * `vars` nên ổn định (khai báo ngoài component hoặc bọc useCallback) để effect không chạy lại.
 * React chỉ render lại khi đổi cảnh (trả về chỉ số cảnh đang mở), không render theo từng pixel cuộn.
 */
export function useStoryProgress(track: RefObject<HTMLElement | null>, scenes: number, vars: (p: number) => Record<string, number>) {
  const [active, setActive] = useState(0);
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      el.style.setProperty("--p", "1");
      for (const [k, val] of Object.entries(vars(1))) el.style.setProperty(k, String(val));
      el.querySelectorAll<HTMLElement>("[data-scene]").forEach(s => s.style.setProperty("--q", "1"));
      return;
    }
    const sceneEls = Array.from(el.querySelectorAll<HTMLElement>("[data-scene]"));
    let raf = 0;
    let last = -1;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const span = r.height - innerHeight;
      const p = span > 0 ? clamp01(-r.top / span) : 0;
      el.style.setProperty("--p", p.toFixed(4));
      for (const [k, val] of Object.entries(vars(p))) el.style.setProperty(k, val.toFixed(4));
      // Mỗi cảnh chiếm một khoảng bằng nhau; --q chạy 0→1 trong khoảng của nó.
      const pos = p * scenes;
      sceneEls.forEach((s, i) => s.style.setProperty("--q", clamp01(pos - i).toFixed(4)));
      const idx = Math.min(scenes - 1, Math.floor(pos));
      if (idx !== last) { last = idx; setActive(idx); }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => { removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); cancelAnimationFrame(raf); };
  }, [track, scenes, vars]);
  return active;
}

export const prefersReducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Scroll reveal + stagger cho mọi tờ giấy (.sheet) trong `root`.
 * Tờ nào lọt vào màn hình cùng lúc thì hiện lần lượt cách nhau 70ms; tờ ở dưới hiện khi cuộn tới.
 * Chỉ JS mới gắn trạng thái ẩn (.rv), nên khi tắt JS hoặc giảm chuyển động nội dung vẫn hiện bình thường.
 * Dùng useLayoutEffect + MutationObserver (chạy trước khi vẽ) để không có khung hình nháy hiện rồi ẩn.
 */
export function useScrollReveal(root: RefObject<HTMLElement | null>, key: unknown) {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || prefersReducedMotion() || typeof IntersectionObserver === "undefined") return;
    const seen = new WeakSet<Element>();
    const pending = new Set<HTMLElement>();
    const io = new IntersectionObserver(entries => {
      let n = 0;
      const show = (t: HTMLElement) => {
        t.style.setProperty("--rv-delay", `${Math.min(n++, 6) * 70}ms`);
        t.classList.add("rv-in");
        io.unobserve(t);
        pending.delete(t);
      };
      if (!entries.some(e => e.isIntersecting)) return;
      for (const e of entries) if (e.isIntersecting) show(e.target as HTMLElement);
      // Cuộn nhảy (phím End, liên kết neo) bỏ qua các tờ ở giữa: tờ nào đã nằm phía trên mép dưới màn hình thì hiện luôn.
      for (const t of pending) if (t.getBoundingClientRect().top < innerHeight) show(t);
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
    const scan = () => {
      el.querySelectorAll<HTMLElement>(".sheet").forEach(t => {
        if (seen.has(t)) return;
        seen.add(t);
        // Bỏ qua tờ giấy trong hộp thoại và tờ lồng trong một tờ đã có hiệu ứng.
        if (t.closest("dialog") || t.parentElement?.closest(".rv")) return;
        t.classList.add("rv");
        pending.add(t);
        io.observe(t);
      });
    };
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(el, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); pending.clear(); };
  }, [root, key]);
}

/**
 * Magnetic button: nút chính (.btn-primary) hút nhẹ theo con trỏ chuột, tối đa vài px để vùng bấm gần như không đổi.
 * Một listener ủy quyền cho cả trang; bỏ qua cảm ứng, bút và chế độ giảm chuyển động. Trả về hàm gỡ.
 */
export function installMagnetic(): () => void {
  if (typeof document === "undefined" || prefersReducedMotion()) return () => {};
  let active: HTMLElement | null = null;
  const reset = () => { if (active) { active.style.removeProperty("--mx"); active.style.removeProperty("--my"); active = null; } };
  const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const b = (e.target as Element | null)?.closest?.<HTMLElement>(".btn-primary") ?? null;
    if (b !== active) reset();
    if (!b || (b as HTMLButtonElement).disabled) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty("--mx", `${clamp((e.clientX - r.left - r.width / 2) * 0.18, 5).toFixed(1)}px`);
    b.style.setProperty("--my", `${clamp((e.clientY - r.top - r.height / 2) * 0.25, 3).toFixed(1)}px`);
    active = b;
  };
  const onOut = (e: PointerEvent) => { if (!e.relatedTarget) reset(); };
  document.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerout", onOut, { passive: true });
  return () => { document.removeEventListener("pointermove", onMove); document.removeEventListener("pointerout", onOut); reset(); };
}
