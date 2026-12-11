import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { APP_NAME, PASSWORD_MIN } from "@shared/domain";
import { Field } from "@/components/ui";
import { guestStore } from "@/data/guestStore";
import { useData } from "@/data/DataProvider";
import { errMsg } from "@/lib/errors";
import { trpc } from "@/lib/trpc";
import { Modal } from "@/components/Modal";

export default function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { refreshSession, importBundle, allowRegistration, user } = useData();
  const [, nav] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [offerImport, setOfferImport] = useState(false);
  const login = trpc.auth.login.useMutation();
  const register = trpc.auth.register.useMutation();
  const isRegister = mode === "register";
  const flow = useRef(false); // đang trong luồng đăng nhập/đăng ký của chính trang này (đừng tự chuyển hướng)
  // Đã đăng nhập mà vẫn vào /login hoặc /register (nhấn Back, mở tab cũ…) → về trang chủ.
  useEffect(() => { if (user && !flow.current) nav("/", { replace: true }); }, [user, nav]);

  // Vừa đăng nhập/đăng ký xong thì mở câu chuyện trước, rồi người dùng bấm "Mở sổ" để vào trang Hôm nay.
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    flow.current = true;
    try {
      if (isRegister) await register.mutateAsync({ email, password, displayName: name || email.split("@")[0] });
      else await login.mutateAsync({ email, password });
      await refreshSession();
      if (guestStore.hasUserData()) setOfferImport(true);
      else { toast.success(isRegister ? "Chào mừng bạn đến với WellNest" : "Đã đăng nhập"); nav("/story"); }
    } catch (err) { flow.current = false; setError(errMsg(err)); } finally { setBusy(false); }
  }

  async function doImport() {
    try {
      const r = await importBundle(guestStore.get() as never, "merge");
      guestStore.reset();
      toast.success(`Đã chuyển ${r.journal} nhật ký, ${r.sleep} đêm ngủ, ${r.habitLogs} lượt thói quen`);
    } catch (err) { toast.error(errMsg(err)); }
    nav("/story");
  }

  return (
    <div className="mx-auto max-w-md pt-6 lg:pt-14">
      <h1 className="hand text-3xl">{isRegister ? "Tạo tài khoản" : "Đăng nhập"}</h1>
      <p className="mt-1 text-ink-2">{isRegister ? `Đồng bộ nhật ký, giấc ngủ và thói quen giữa các thiết bị trong ${APP_NAME}.` : "Chào mừng bạn quay lại."}</p>
      <form onSubmit={submit} className="sheet mt-6 space-y-4 p-5" noValidate>
        {isRegister && <Field label="Tên hiển thị" htmlFor="a-name"><input id="a-name" className="input" value={name} onChange={e => setName(e.target.value)} maxLength={80} autoComplete="nickname" placeholder="Bạn muốn được gọi là gì?" /></Field>}
        <Field label="Email" htmlFor="a-email"><input id="a-email" type="email" className="input" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required autoFocus /></Field>
        <Field label="Mật khẩu" htmlFor="a-pw" hint={isRegister ? `Ít nhất ${PASSWORD_MIN} ký tự` : undefined}>
          <input id="a-pw" type="password" className="input" value={password} onChange={e => setPassword(e.target.value)} autoComplete={isRegister ? "new-password" : "current-password"} required minLength={isRegister ? PASSWORD_MIN : 1} />
        </Field>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-primary w-full" disabled={busy || !email || !password}>{busy ? "Đang xử lý…" : isRegister ? "Tạo tài khoản" : "Đăng nhập"}</button>
      </form>
      <p className="mt-4 text-sm text-ink-2">
        {isRegister ? <>Đã có tài khoản? <Link href="/login" className="font-semibold text-accent underline">Đăng nhập</Link></> : allowRegistration ? <>Chưa có tài khoản? <Link href="/register" className="font-semibold text-accent underline">Đăng ký</Link></> : "Máy chủ này đang tạm đóng đăng ký."}
        {" "}Hoặc <Link href="/" className="underline">tiếp tục ở chế độ khách</Link>.
      </p>
      <Modal open={offerImport} onClose={() => { setOfferImport(false); nav("/story"); }} title="Chuyển dữ liệu trên thiết bị này?"
        footer={<><button className="btn" onClick={() => { setOfferImport(false); nav("/story"); }}>Để sau</button><button className="btn btn-primary" onClick={doImport}>Chuyển vào tài khoản</button></>}>
        <p>Thiết bị này đang có nhật ký, giấc ngủ hoặc thói quen bạn đã ghi ở chế độ khách. Bạn có muốn đưa chúng vào tài khoản không?</p>
        <p className="hint mt-2">Dữ liệu trùng sẽ được bỏ qua, dữ liệu sẵn có trong tài khoản được giữ nguyên.</p>
      </Modal>
    </div>
  );
}
