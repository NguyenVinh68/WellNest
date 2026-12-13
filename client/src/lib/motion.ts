import { useLayoutEffect, type RefObject } from "react";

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
