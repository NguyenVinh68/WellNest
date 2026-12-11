import { BookOpenText, CalendarHeart, ChartNoAxesCombined, Ellipsis, ListChecks, LogIn, LogOut, MoonStar, NotebookPen, Settings as SettingsIcon, Share2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { APP_NAME, APP_TAGLINE } from "@shared/domain";
import { useData } from "@/data/DataProvider";
import { cn } from "@/lib/cn";
import { errMsg } from "@/lib/errors";
import { installMagnetic, useScrollReveal } from "@/lib/motion";
import { trpc } from "@/lib/trpc";
import { Modal } from "./Modal";

const MAIN = [
  { href: "/", label: "Hôm nay", icon: CalendarHeart },
  { href: "/journal", label: "Nhật ký", icon: NotebookPen },
  { href: "/sleep", label: "Giấc ngủ", icon: MoonStar },
  { href: "/habits", label: "Thói quen", icon: ListChecks },
  { href: "/insights", label: "Nhìn lại", icon: ChartNoAxesCombined },
] as const;
const MORE = [
  { href: "/share", label: "Chia sẻ", icon: Share2 },
  { href: "/settings", label: "Cài đặt", icon: SettingsIcon },
] as const;

function useActive() {
  const [loc] = useLocation();
  return (href: string) => (href === "/" ? loc === "/" : loc === href || loc.startsWith(href + "/"));
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-lg">
      <svg width="30" height="30" viewBox="0 0 64 64" aria-hidden><rect width="64" height="64" rx="14" fill="var(--accent)" /><path className="logo-arc" pathLength={1} d="M14 46c0-12 8-20 18-20s18 8 18 20" fill="none" stroke="var(--accent-ink)" strokeWidth="5" strokeLinecap="round" /><circle className="logo-dot" cx="32" cy="22" r="5" fill="var(--hl)" /></svg>
      <span><span className="hand block text-xl font-semibold leading-none">{APP_NAME}</span><span className="hint hidden leading-tight lg:block">{APP_TAGLINE}</span></span>
    </Link>
  );
}

/** Lối vào duy nhất để xem lại câu chuyện (không nằm trong menu). */
function StoryButton() {
  return (
    <Link href="/story" className="btn btn-ghost btn-sm gap-1.5 text-ink-2 hover:text-ink" title="Xem lại câu chuyện WellNest">
      <BookOpenText size={16} aria-hidden /> Câu chuyện
    </Link>
  );
}

function AccountBlock({ compact }: { compact?: boolean }) {
  const { mode, user, refreshSession } = useData();
  const [, nav] = useLocation();
  const logout = trpc.auth.logout.useMutation();
  async function doLogout() {
    try { await logout.mutateAsync(); await refreshSession(); toast.success("Đã đăng xuất"); nav("/"); } catch (e) { toast.error(errMsg(e)); }
  }
  if (mode === "account" && user) {
    return (
      <div className={cn("flex items-center justify-between gap-2", !compact && "rounded-xl border border-line bg-surface p-3")}>
        <div className="min-w-0"><div className="truncate text-sm font-semibold">{user.displayName}</div><div className="hint truncate">{user.email}</div></div>
        <button className="btn btn-ghost btn-icon btn-sm" onClick={doLogout} aria-label="Đăng xuất" title="Đăng xuất"><LogOut size={17} /></button>
      </div>
    );
  }
  return (
    <div className={cn(!compact && "rounded-xl border border-dashed border-line bg-surface p-3")}>
      <p className="text-sm font-semibold">Chế độ khách</p>
      <p className="hint mb-2">Dữ liệu chỉ nằm trên thiết bị này. Đăng nhập để đồng bộ và sao lưu.</p>
      <Link href="/login" className="btn btn-sm w-full gap-1.5 whitespace-nowrap px-2"><LogIn size={16} /> Đăng nhập / Đăng ký</Link>
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const isActive = useActive();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = MORE.some(m => isActive(m.href));
  const [loc] = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  useScrollReveal(mainRef, loc);
  useEffect(() => installMagnetic(), []);
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16.75rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">Bỏ qua điều hướng</a>

      {/* Thanh bên – máy tính */}
      <aside className="binder no-print sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface py-5 pl-4 pr-9 lg:flex">
        <Brand />
        <nav aria-label="Điều hướng chính" className="mt-7 flex flex-1 flex-col gap-1">
          {[...MAIN, ...MORE].map(n => (
            <Link key={n.href} href={n.href} aria-current={isActive(n.href) ? "page" : undefined} className={cn("nav-link flex min-h-10 items-center gap-3 rounded-[10px] px-3 text-[0.95rem] font-medium transition-colors", isActive(n.href) ? "bg-accent-soft text-accent" : "text-ink-2 hover:bg-accent-soft hover:text-ink", n.href === "/share" && "mt-3")}>
              <n.icon size={19} aria-hidden /> {n.label}
            </Link>
          ))}
        </nav>
        <AccountBlock />
      </aside>

      {/* Thanh trên – điện thoại */}
      <header className="no-print sticky top-0 z-20 flex items-center justify-between border-b border-line bg-surface/95 px-4 py-2.5 backdrop-blur lg:hidden" style={{ paddingTop: "max(0.625rem, env(safe-area-inset-top))" }}>
        <Brand />
        <StoryButton />
      </header>

      <main id="main" ref={mainRef} className="paper margin-line min-w-0 px-4 pb-28 pt-5 sm:px-8 lg:pb-12 lg:pl-12 lg:pr-10 lg:pt-8">
        {/* Nút xem lại câu chuyện ở góc trên bên phải (máy tính); trên điện thoại nút nằm ở thanh trên */}
        <div className="no-print mx-auto mb-1 hidden max-w-4xl justify-end lg:flex"><StoryButton /></div>
        {/* key theo đường dẫn: mỗi lần đổi trang, khung nội dung chạy lại hiệu ứng lật trang */}
        <div key={loc} className="page-in mx-auto max-w-4xl">{children}</div>
      </main>

      {/* Thanh dưới – điện thoại */}
      <nav aria-label="Điều hướng chính" className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-line bg-surface lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        {MAIN.map(n => (
          <Link key={n.href} href={n.href} aria-current={isActive(n.href) ? "page" : undefined} className={cn("tab-link flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium", isActive(n.href) ? "text-accent" : "text-ink-2")}>
            <n.icon size={21} aria-hidden /> {n.label}
          </Link>
        ))}
        <button type="button" onClick={() => setMoreOpen(true)} className={cn("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium", moreActive ? "text-accent" : "text-ink-2")}><Ellipsis size={21} aria-hidden /> Thêm</button>
      </nav>
      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="Thêm">
        <div className="space-y-2" onClick={() => setMoreOpen(false)}>
          {MORE.map(n => <Link key={n.href} href={n.href} className="btn w-full justify-start"><n.icon size={18} /> {n.label}</Link>)}
        </div>
        <div className="mt-4"><AccountBlock compact /></div>
      </Modal>
    </div>
  );
}
