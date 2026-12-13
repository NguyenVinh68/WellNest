import { Check, Copy, Link2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";
import { Field, EmptyState, PageHeader } from "@/components/ui";
import { useData } from "@/data/DataProvider";
import { cn } from "@/lib/cn";
import { errMsg } from "@/lib/errors";
import { trpc } from "@/lib/trpc";

const STATUS: Record<string, { text: string; cls: string }> = {
  active: { text: "Đang hoạt động", cls: "text-good" },
  expired: { text: "Đã hết hạn", cls: "text-ink-2" },
  revoked: { text: "Đã thu hồi", cls: "text-ink-2" },
};
const fmtDT = (d: Date | string) => new Date(d).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

export default function SharePage() {
  const { mode, today } = useData();
  const utils = trpc.useUtils();
  const list = trpc.share.list.useQuery(undefined, { enabled: mode === "account" });
  const create = trpc.share.create.useMutation();
  const revoke = trpc.share.revoke.useMutation();

  const [label, setLabel] = useState("");
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30 | 90>(30);
  const [expiresInDays, setExpiresInDays] = useState<1 | 7 | 30>(7);
  const [inc, setInc] = useState({ includeSleep: true, includeMood: true, includeHabits: true, includeJournalText: false });
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (mode !== "account") {
    return (
      <>
        <PageHeader title="Chia sẻ" sub="Gửi một bản chụp dữ liệu cho bác sĩ, người thân hoặc huấn luyện viên" />
        <EmptyState title="Cần có tài khoản để tạo liên kết chia sẻ" action={<Link href="/login" className="btn btn-primary">Đăng nhập / Đăng ký</Link>}>
          Dữ liệu ở chế độ khách chỉ nằm trên thiết bị này nên không thể tạo liên kết công khai. Bạn vẫn có thể xuất Excel hoặc in trang “Nhìn lại” thành PDF.
        </EmptyState>
      </>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const r = await create.mutateAsync({ today, label, rangeDays, expiresInDays, ...inc });
      setLink(`${window.location.origin}/share/${r.token}`);
      setCopied(false);
      setLabel("");
      await utils.share.list.invalidate();
    } catch (err) { toast.error(errMsg(err)); }
  }
  async function copy() {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); setCopied(true); toast.success("Đã sao chép liên kết"); } catch { toast.error("Không sao chép được – hãy chọn và sao chép thủ công"); }
  }
  async function doRevoke(id: string) {
    try { await revoke.mutateAsync({ id }); await utils.share.list.invalidate(); toast.success("Đã thu hồi – liên kết này không còn mở được"); } catch (err) { toast.error(errMsg(err)); }
  }
  const nothing = !inc.includeSleep && !inc.includeMood && !inc.includeHabits && !inc.includeJournalText;
  // Hàm dựng (không phải component): khai báo component bên trong render sẽ khiến React gỡ/lắp lại ô tick mỗi lần bấm, làm mất tiêu điểm bàn phím.
  const check1 = ({ k, label: l, hint }: { k: keyof typeof inc; label: string; hint?: string }) => (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3 has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
      <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--accent)]" checked={inc[k]} onChange={e => setInc(s => ({ ...s, [k]: e.target.checked }))} />
      <span><span className="block font-medium">{l}</span>{hint && <span className="hint">{hint}</span>}</span>
    </label>
  );

  return (
    <>
      <PageHeader title="Chia sẻ" sub="Tạo một bản chụp dữ liệu chỉ-đọc, có thời hạn, thu hồi được bất cứ lúc nào" />

      {link && (
        <section className="sheet mb-5 border-accent p-5" aria-live="polite">
          <p className="flex items-center gap-2 font-semibold"><Link2 size={18} /> Liên kết đã sẵn sàng</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input readOnly className="input min-w-0 flex-1" value={link} onFocus={e => e.currentTarget.select()} aria-label="Liên kết chia sẻ" />
            <button className="btn btn-primary" onClick={copy}>{copied ? <Check size={17} /> : <Copy size={17} />} {copied ? "Đã chép" : "Sao chép"}</button>
          </div>
          <p className="hint mt-2">Vì lý do bảo mật, liên kết chỉ hiện đúng một lần này – máy chủ chỉ lưu bản băm nên không thể hiển thị lại. Nếu lỡ mất, hãy thu hồi và tạo liên kết mới.</p>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <form onSubmit={submit} className="sheet space-y-4 p-5" aria-label="Tạo liên kết chia sẻ">
          <h2 className="hand text-xl">Liên kết mới</h2>
          <Field label="Đặt tên để nhớ" htmlFor="sh-label" hint="Ví dụ: Gửi bác sĩ Lan – tháng 12"><input id="sh-label" className="input" value={label} onChange={e => setLabel(e.target.value)} maxLength={100} required /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Khoảng dữ liệu" htmlFor="sh-range">
              <select id="sh-range" className="select" value={rangeDays} onChange={e => setRangeDays(Number(e.target.value) as typeof rangeDays)}>
                {[7, 14, 30, 90].map(n => <option key={n} value={n}>{n} ngày gần nhất</option>)}
              </select>
            </Field>
            <Field label="Hết hạn sau" htmlFor="sh-exp">
              <select id="sh-exp" className="select" value={expiresInDays} onChange={e => setExpiresInDays(Number(e.target.value) as typeof expiresInDays)}>
                <option value={1}>1 ngày</option><option value={7}>7 ngày</option><option value={30}>30 ngày</option>
              </select>
            </Field>
          </div>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium">Dữ liệu được chia sẻ</legend>
            {check1({ k: "includeSleep", label: "Giấc ngủ", hint: "Giờ đi ngủ, giờ dậy, chất lượng" })}
            {check1({ k: "includeMood", label: "Cảm xúc", hint: "Chỉ nhãn cảm xúc theo ngày, không kèm chữ" })}
            {check1({ k: "includeHabits", label: "Thói quen", hint: "Tên thói quen và số lần hoàn thành" })}
            {check1({ k: "includeJournalText", label: "Nội dung nhật ký", hint: "Tiêu đề, nội dung và nhãn – cân nhắc kỹ, đây là phần riêng tư nhất" })}
          </fieldset>
          <button className="btn btn-primary w-full" disabled={create.isPending || nothing || !label.trim()}>{create.isPending ? "Đang tạo…" : "Tạo liên kết"}</button>
          <p className="hint flex gap-2"><ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden /> Người xem không cần tài khoản, chỉ thấy bản chụp tại thời điểm tạo và không truy cập được dữ liệu gốc của bạn.</p>
        </form>

        <section className="sheet p-5" aria-labelledby="sh-list">
          <h2 id="sh-list" className="hand text-xl">Liên kết đã tạo</h2>
          {list.isLoading ? <p className="mt-3 text-ink-2">Đang tải…</p> : !list.data?.length ? <p className="mt-3 text-sm text-ink-2">Chưa có liên kết nào.</p> : (
            <ul className="ruled mt-2">
              {list.data.map(s => (
                <li key={s.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{s.label}</p>
                    <p className={cn("text-sm", STATUS[s.status].cls)}>{STATUS[s.status].text}</p>
                    <p className="hint">Tạo {fmtDT(s.createdAt)} · hết hạn {fmtDT(s.expiresAt)} · {s.viewCount} lượt xem{s.lastViewedAt ? `, gần nhất ${fmtDT(s.lastViewedAt)}` : ""}</p>
                  </div>
                  {s.status === "active" && <button className="btn btn-sm btn-danger shrink-0" onClick={() => doRevoke(s.id)} disabled={revoke.isPending}>Thu hồi</button>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
