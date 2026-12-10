import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

/** Hộp thoại dùng thẻ <dialog> gốc: tự khóa tiêu điểm, đóng bằng Esc, đọc được bằng trình đọc màn hình. */
export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="modal" style={wide ? { width: "min(720px, calc(100vw - 24px))" } : undefined} aria-labelledby="modal-title" onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }}>
      {open && (
        <div className="flex max-h-[calc(100dvh-24px)] flex-col">
          <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
            <h2 id="modal-title" className="text-lg font-semibold">{title}</h2>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Đóng"><X size={18} /></button>
          </header>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
          {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
