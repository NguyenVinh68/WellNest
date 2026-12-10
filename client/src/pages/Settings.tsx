import { Bell, Download, FileUp, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { bundleSchema, defaultSettings, PASSWORD_MIN, settingsSchema, type BundleInput, type Settings } from "@shared/domain";
import { makeDemoBundle } from "@shared/demo";
import { Field, PageHeader, Segmented } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { useData } from "@/data/DataProvider";
import { exportJson, exportXlsx } from "@/lib/export";
import { errMsg } from "@/lib/errors";
import { fromLegacyEntries } from "@/lib/legacy";
import { askNotificationPermission, notificationsSupported } from "@/lib/reminders";
import { trpc } from "@/lib/trpc";

function Section({ title, children, id }: { title: string; children: React.ReactNode; id: string }) {
  return <section className="sheet p-5" aria-labelledby={id}><h2 id={id} className="hand mb-3 text-xl">{title}</h2><div className="space-y-4">{children}</div></section>;
}
function Toggle({ checked, onChange, label, children }: { checked: boolean; onChange: (v: boolean) => void; label: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" role="switch" className="h-5 w-5 accent-[var(--accent)]" checked={checked} onChange={e => onChange(e.target.checked)} /><span className="font-medium">{label}</span></label>
      {children}
    </div>
  );
}

export default function SettingsPage() {
  const { bundle, today, mode, user, saveSettings, importBundle, wipe, refreshSession } = useData();
  const [, nav] = useLocation();
  const [draft, setDraft] = useState<Settings>(bundle.settings);
  const dirty = JSON.stringify(draft) !== JSON.stringify(bundle.settings);
  // Khi dữ liệu tải xong/đổi tài khoản mà người dùng chưa sửa gì, đồng bộ lại bản nháp.
  const lastSaved = useRef(bundle.settings);
  useEffect(() => { if (lastSaved.current !== bundle.settings) { if (!dirty) setDraft(bundle.settings); lastSaved.current = bundle.settings; } }, [bundle.settings, dirty]);

  const [perm, setPerm] = useState<string>(() => (notificationsSupported() ? Notification.permission : "unsupported"));
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ data: BundleInput; kind: "WellNest" | "WellNote cũ"; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [wipeText, setWipeText] = useState("");
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [name, setName] = useState(user?.displayName ?? "");
  const [pw, setPw] = useState({ current: "", next: "" });
  const [delOpen, setDelOpen] = useState(false);
  const [delPw, setDelPw] = useState("");
  const updateProfile = trpc.auth.updateProfile.useMutation();
  const changePassword = trpc.auth.changePassword.useMutation();
  const deleteAccount = trpc.auth.deleteAccount.useMutation();
  useEffect(() => { setName(user?.displayName ?? ""); }, [user?.displayName]);

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setDraft(d => ({ ...d, [k]: v }));
  const setRem = <K extends keyof Settings["reminders"]>(k: K, patch: Partial<Settings["reminders"][K]>) => setDraft(d => ({ ...d, reminders: { ...d.reminders, [k]: { ...d.reminders[k], ...patch } } }));

  async function save() {
    const parsed = settingsSchema.safeParse(draft);
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Cài đặt chưa hợp lệ");
    try { await saveSettings(parsed.data); toast.success("Đã lưu cài đặt"); } catch (e) { toast.error(errMsg(e)); }
  }
  async function enableNotifications() {
    const r = await askNotificationPermission();
    setPerm(r);
    if (r === "denied") toast.error("Trình duyệt đang chặn thông báo. Bạn có thể bật lại trong cài đặt trang web.");
  }
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) return toast.error("Tệp lớn hơn 8 MB – quá lớn để nhập.");
    try {
      const json: unknown = JSON.parse(await f.text());
      if (Array.isArray(json)) setPending({ data: bundleSchema.parse(fromLegacyEntries(json)), kind: "WellNote cũ", name: f.name });
      else {
        const r = bundleSchema.safeParse(json);
        if (!r.success) throw new Error(`Tệp không đúng định dạng sao lưu WellNest (${r.error.issues[0]?.path.join(".") || "gốc"}: ${r.error.issues[0]?.message}).`);
        setPending({ data: r.data, kind: "WellNest", name: f.name });
      }
    } catch (err) { toast.error(err instanceof SyntaxError ? "Tệp không phải JSON hợp lệ." : errMsg(err)); }
  }
  async function doImport(m: "merge" | "replace") {
    if (!pending) return;
    setBusy(true);
    try {
      const r = await importBundle(pending.data, m);
      toast.success(`Đã nhập ${r.journal} nhật ký, ${r.sleep} đêm ngủ, ${r.habitLogs} lượt thói quen, ${r.habits} thói quen mới`);
      setPending(null);
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  }
  async function loadDemo() {
    setBusy(true);
    try {
      await importBundle(bundleSchema.parse(makeDemoBundle(today)), "merge");
      toast.success("Đã thêm 75 ngày dữ liệu mẫu");
      setConfirmDemo(false);
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  }
  async function doWipe() {
    setBusy(true);
    try { await wipe(); toast.success("Đã xóa toàn bộ dữ liệu"); setConfirmWipe(false); setWipeText(""); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  }
  async function doDelete() {
    setBusy(true);
    try { await deleteAccount.mutateAsync({ password: delPw }); await refreshSession(); toast.success("Đã xóa tài khoản và dữ liệu"); setDelOpen(false); nav("/"); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Cài đặt" sub={mode === "account" ? `Đăng nhập với ${user?.email}` : "Chế độ khách – dữ liệu nằm trên thiết bị này"}>
        <button className="btn btn-primary" onClick={save} disabled={!dirty}>{dirty ? "Lưu thay đổi" : "Đã lưu"}</button>
      </PageHeader>

      <div className="space-y-5">
        {mode === "account" && (
          <Section id="s-profile" title="Hồ sơ">
            <form className="flex flex-wrap items-end gap-3" onSubmit={async e => { e.preventDefault(); try { await updateProfile.mutateAsync({ displayName: name }); await refreshSession(); toast.success("Đã cập nhật tên hiển thị"); } catch (err) { toast.error(errMsg(err)); } }}>
              <div className="min-w-48 flex-1"><Field label="Tên hiển thị" htmlFor="s-name"><input id="s-name" className="input" value={name} onChange={e => setName(e.target.value)} maxLength={80} /></Field></div>
              <button className="btn" disabled={!name.trim() || name === user?.displayName || updateProfile.isPending}>Cập nhật</button>
            </form>
          </Section>
        )}

        <Section id="s-pref" title="Tùy chọn">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Mục tiêu giấc ngủ (giờ/đêm)" htmlFor="s-goal" hint="Từ 4 đến 12 giờ">
              <input id="s-goal" type="number" inputMode="decimal" className="input" min={4} max={12} step={0.5} value={draft.sleepGoalHours} onChange={e => set("sleepGoalHours", Number(e.target.value))} />
            </Field>
            <div><span className="mb-1.5 block text-sm font-medium">Tuần bắt đầu từ</span><Segmented label="Tuần bắt đầu từ" value={draft.weekStartsOn} onChange={v => set("weekStartsOn", v)} options={[{ value: 1, label: "Thứ hai" }, { value: 0, label: "Chủ nhật" }]} /></div>
          </div>
          <div><span className="mb-1.5 block text-sm font-medium">Giao diện</span><Segmented label="Giao diện" value={draft.theme === "dark" ? "dark" : "light"} onChange={v => set("theme", v)} options={[{ value: "light", label: "Trang vở (trắng)" }, { value: "dark", label: "Tối" }]} /></div>
        </Section>

        <Section id="s-rem" title="Nhắc nhở">
          <p className="hint">Nhắc nhở chỉ chạy khi WellNest đang mở trong một tab trình duyệt. Trang web không thể tự đánh thức điện thoại khi đã đóng – nếu cần nhắc ngoài giờ, hãy dùng báo thức của máy.</p>
          {perm !== "granted" && perm !== "unsupported" && <button className="btn btn-sm" onClick={enableNotifications} disabled={perm === "denied"}><Bell size={16} /> {perm === "denied" ? "Thông báo đang bị chặn" : "Cho phép thông báo hệ thống"}</button>}
          {perm === "unsupported" && <p className="hint">Trình duyệt này không hỗ trợ thông báo hệ thống; WellNest sẽ nhắc bằng thông báo trong trang.</p>}
          <Toggle checked={draft.reminders.water.enabled} onChange={v => setRem("water", { enabled: v })} label="Nhắc uống nước">
            <label className="flex items-center gap-2 text-sm text-ink-2">mỗi <select className="select !w-auto" value={draft.reminders.water.intervalMin} onChange={e => setRem("water", { intervalMin: Number(e.target.value) })} aria-label="Khoảng cách nhắc uống nước">{[30, 60, 90, 120, 180, 240].map(n => <option key={n} value={n}>{n} phút</option>)}</select></label>
          </Toggle>
          <Toggle checked={draft.reminders.habits.enabled} onChange={v => setRem("habits", { enabled: v })} label="Nhắc thói quen còn dở">
            <label className="flex items-center gap-2 text-sm text-ink-2">lúc <input type="time" className="input !w-auto" value={draft.reminders.habits.time} onChange={e => setRem("habits", { time: e.target.value })} aria-label="Giờ nhắc thói quen" /></label>
          </Toggle>
          <Toggle checked={draft.reminders.sleep.enabled} onChange={v => setRem("sleep", { enabled: v })} label="Nhắc chuẩn bị đi ngủ">
            <label className="flex items-center gap-2 text-sm text-ink-2">lúc <input type="time" className="input !w-auto" value={draft.reminders.sleep.time} onChange={e => setRem("sleep", { time: e.target.value })} aria-label="Giờ nhắc đi ngủ" /></label>
          </Toggle>
          <Toggle checked={draft.quietHours.enabled} onChange={v => setDraft(d => ({ ...d, quietHours: { ...d.quietHours, enabled: v } }))} label="Giờ yên tĩnh (không nhắc)">
            <span className="flex items-center gap-2 text-sm text-ink-2">
              <input type="time" className="input !w-auto" value={draft.quietHours.start} onChange={e => setDraft(d => ({ ...d, quietHours: { ...d.quietHours, start: e.target.value } }))} aria-label="Bắt đầu giờ yên tĩnh" /> đến
              <input type="time" className="input !w-auto" value={draft.quietHours.end} onChange={e => setDraft(d => ({ ...d, quietHours: { ...d.quietHours, end: e.target.value } }))} aria-label="Kết thúc giờ yên tĩnh" />
            </span>
          </Toggle>
        </Section>

        <Section id="s-data" title="Dữ liệu của bạn">
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={() => exportXlsx(bundle, today).catch(e => toast.error(errMsg(e)))}><Download size={17} /> Xuất Excel</button>
            <button className="btn" onClick={() => exportJson(bundle, today)}><Download size={17} /> Sao lưu JSON</button>
            <button className="btn" onClick={() => fileRef.current?.click()}><Upload size={17} /> Nhập từ tệp JSON</button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={onFile} aria-label="Chọn tệp JSON để nhập" tabIndex={-1} />
          </div>
          <p className="hint">Nhập được cả tệp sao lưu của WellNest lẫn mảng <code>wellnote-entries-v1</code> lấy từ localStorage của bản WellNote cũ.</p>
          <div className="flex flex-wrap gap-2 border-t border-dashed border-line pt-4">
            <button className="btn" onClick={() => setConfirmDemo(true)}><FileUp size={17} /> Thêm dữ liệu mẫu</button>
            <button className="btn btn-danger" onClick={() => setConfirmWipe(true)}><Trash2 size={17} /> Xóa toàn bộ dữ liệu</button>
          </div>
        </Section>

        {mode === "account" && (
          <Section id="s-sec" title="Tài khoản và bảo mật">
            {/* items-start + nhãn ẩn cho nút: ô nhập và nút luôn cùng một hàng, dòng gợi ý dưới "Mật khẩu mới" không đẩy lệch cột. */}
            <form className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start" onSubmit={async e => { e.preventDefault(); try { await changePassword.mutateAsync(pw); setPw({ current: "", next: "" }); await refreshSession(); toast.success("Đã đổi mật khẩu. Các thiết bị khác sẽ bị đăng xuất."); } catch (err) { toast.error(errMsg(err)); } }}>
              <Field label="Mật khẩu hiện tại" htmlFor="s-pw1"><input id="s-pw1" type="password" className="input" autoComplete="current-password" value={pw.current} onChange={e => setPw(p => ({ ...p, current: e.target.value }))} /></Field>
              <Field label="Mật khẩu mới" htmlFor="s-pw2" hint={`Ít nhất ${PASSWORD_MIN} ký tự`}><input id="s-pw2" type="password" className="input" autoComplete="new-password" minLength={PASSWORD_MIN} value={pw.next} onChange={e => setPw(p => ({ ...p, next: e.target.value }))} /></Field>
              <div>
                <span className="label invisible hidden sm:block" aria-hidden>&nbsp;</span>
                <button className="btn w-full sm:w-auto" disabled={!pw.current || pw.next.length < PASSWORD_MIN || changePassword.isPending}>Đổi mật khẩu</button>
              </div>
            </form>
            <div className="border-t border-dashed border-line pt-4"><button className="btn btn-danger" onClick={() => setDelOpen(true)}>Xóa tài khoản…</button></div>
          </Section>
        )}
        <button className="btn btn-ghost btn-sm" onClick={() => setDraft(defaultSettings())}>Đặt lại cài đặt về mặc định (chưa lưu)</button>
      </div>

      <Modal open={!!pending} onClose={() => !busy && setPending(null)} title="Nhập dữ liệu" footer={<><button className="btn" onClick={() => setPending(null)} disabled={busy}>Hủy</button><button className="btn btn-danger" onClick={() => doImport("replace")} disabled={busy}>Thay thế tất cả</button><button className="btn btn-primary" onClick={() => doImport("merge")} disabled={busy}>Gộp vào dữ liệu hiện có</button></>}>
        {pending && (
          <div className="space-y-2">
            <p>Tệp <strong>{pending.name}</strong> (định dạng {pending.kind}) có {pending.data.journal.length} nhật ký, {pending.data.sleep.length} đêm ngủ, {pending.data.habits.length} thói quen và {pending.data.habitLogs.length} lượt check-in.</p>
            <p className="hint">“Gộp” giữ dữ liệu hiện có và bỏ qua các mục trùng. “Thay thế” xóa dữ liệu hiện tại trước khi nhập – nên sao lưu JSON trước.</p>
          </div>
        )}
      </Modal>
      <Modal open={confirmDemo} onClose={() => setConfirmDemo(false)} title="Thêm dữ liệu mẫu?" footer={<><button className="btn" onClick={() => setConfirmDemo(false)}>Hủy</button><button className="btn btn-primary" onClick={loadDemo} disabled={busy}>Thêm dữ liệu mẫu</button></>}>
        <p>Thêm 75 ngày nhật ký, giấc ngủ và thói quen giả lập để bạn xem các biểu đồ hoạt động ra sao. Dữ liệu được gộp vào dữ liệu hiện có; bạn có thể xóa bất cứ lúc nào.</p>
      </Modal>
      <Modal open={confirmWipe} onClose={() => !busy && setConfirmWipe(false)} title="Xóa toàn bộ dữ liệu?" footer={<><button className="btn" onClick={() => setConfirmWipe(false)}>Giữ lại</button><button className="btn btn-danger" onClick={doWipe} disabled={busy || wipeText !== "XOA"}>Xóa vĩnh viễn</button></>}>
        <div className="space-y-3"><p>Nhật ký, giấc ngủ, thói quen và lịch sử sẽ bị xóa{mode === "account" ? " khỏi máy chủ" : " khỏi thiết bị này"} và không khôi phục được. Hãy sao lưu JSON trước nếu chưa chắc.</p>
          <Field label="Gõ XOA để xác nhận" htmlFor="s-wipe"><input id="s-wipe" className="input" value={wipeText} onChange={e => setWipeText(e.target.value)} autoComplete="off" /></Field></div>
      </Modal>
      <Modal open={delOpen} onClose={() => !busy && setDelOpen(false)} title="Xóa tài khoản?" footer={<><button className="btn" onClick={() => setDelOpen(false)}>Giữ tài khoản</button><button className="btn btn-danger" onClick={doDelete} disabled={busy || !delPw}>Xóa tài khoản</button></>}>
        <div className="space-y-3"><p>Tài khoản, mọi dữ liệu và các liên kết chia sẻ sẽ bị xóa vĩnh viễn trên máy chủ. Nhập mật khẩu để xác nhận.</p>
          <Field label="Mật khẩu" htmlFor="s-delpw"><input id="s-delpw" type="password" className="input" autoComplete="current-password" value={delPw} onChange={e => setDelPw(e.target.value)} /></Field></div>
      </Modal>
    </>
  );
}
