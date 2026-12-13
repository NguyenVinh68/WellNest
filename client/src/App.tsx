import { Route, Router, Switch } from "wouter";
import { Toaster } from "sonner";
import { Shell } from "@/components/Shell";
import { DataProvider, useData } from "@/data/DataProvider";
import { useReminders } from "@/lib/reminders";
import AuthPage from "@/pages/Auth";
import NotFound from "@/pages/NotFound";
import Today from "@/pages/Today";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";

// Các trang nặng hơn tải theo yêu cầu để trang đầu nhẹ.
const Journal = lazy(() => import("@/pages/Journal"));
const Sleep = lazy(() => import("@/pages/Sleep"));
const Habits = lazy(() => import("@/pages/Habits"));
const Insights = lazy(() => import("@/pages/Insights"));
const SharePage = lazy(() => import("@/pages/Share"));
const SharedView = lazy(() => import("@/pages/SharedView"));
const Settings = lazy(() => import("@/pages/Settings"));
const Story = lazy(() => import("@/pages/Story"));

function Loading() {
  return <div className="grid min-h-[40dvh] place-items-center text-ink-2" role="status">Đang tải…</div>;
}

function LoadFailed() {
  const { retryLoad } = useData();
  return (
    <div className="grid min-h-[40dvh] place-items-center text-center" role="alert">
      <div>
        <p className="hand text-xl">Không tải được dữ liệu tài khoản</p>
        <p className="mt-1 text-sm text-ink-2">Máy chủ hoặc mạng đang gặp sự cố. Dữ liệu của bạn vẫn an toàn trên máy chủ.</p>
        <button type="button" className="btn btn-primary mt-4" onClick={retryLoad}>Thử lại</button>
      </div>
    </div>
  );
}

/** Trang dữ liệu chỉ vẽ khi đã có dữ liệu; trang đăng nhập/đăng ký thì không bị gỡ khỏi cây trong lúc tải. */
function Ready({ children }: { children: ReactNode }) {
  const { ready, loadError } = useData();
  return ready ? <>{children}</> : loadError ? <LoadFailed /> : <Loading />;
}

function Gate() {
  const { ready, loadError } = useData();
  useReminders();
  // Màn hình chờ toàn trang chỉ dùng cho lần khởi động đầu. Sau đó (ví dụ vừa đăng nhập xong và đang
  // tải dữ liệu tài khoản) khung giữ nguyên để AuthPage không bị gỡ và mất hộp thoại "chuyển dữ liệu khách".
  const [booted, setBooted] = useState(false);
  useEffect(() => { if (ready) setBooted(true); }, [ready]);
  if (!ready && !booted && !loadError) return <div className="grid min-h-dvh place-items-center bg-paper"><Loading /></div>;
  return (
    <Shell>
      <Suspense fallback={<Loading />}>
        <Switch>
          <Route path="/">{() => <Ready><Today /></Ready>}</Route>
          <Route path="/journal">{() => <Ready><Journal /></Ready>}</Route>
          <Route path="/sleep">{() => <Ready><Sleep /></Ready>}</Route>
          <Route path="/habits">{() => <Ready><Habits /></Ready>}</Route>
          <Route path="/insights">{() => <Ready><Insights /></Ready>}</Route>
          <Route path="/share">{() => <Ready><SharePage /></Ready>}</Route>
          <Route path="/settings">{() => <Ready><Settings /></Ready>}</Route>
          <Route path="/login">{() => <AuthPage mode="login" />}</Route>
          <Route path="/register">{() => <AuthPage mode="register" />}</Route>
          <Route component={NotFound} />
        </Switch>
      </Suspense>
    </Shell>
  );
}

export default function App() {
  return (
    <Router>
      <Toaster position="top-center" richColors closeButton toastOptions={{ style: { fontFamily: "var(--font-sans)" } }} />
      <Switch>
        {/* Trang xem liên kết chia sẻ: công khai, không có khung điều hướng, không đụng tới dữ liệu của người xem */}
        {/* Trang kể chuyện: toàn màn hình, không khung điều hướng, không cần dữ liệu */}
        <Route path="/story">{() => <Suspense fallback={<Loading />}><Story /></Suspense>}</Route>
        <Route path="/share/:token">{p => <Suspense fallback={<Loading />}><SharedView token={p.token} /></Suspense>}</Route>
        <Route>{() => <DataProvider><Gate /></DataProvider>}</Route>
      </Switch>
    </Router>
  );
}
