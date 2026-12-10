import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { todayLocal } from "@shared/dates";
import { emptyBundle, type Bundle, type BundleInput, type Habit, type HabitInput, type JournalEntry, type JournalInput, type Settings, type SleepInput, type SleepLog } from "@shared/domain";
import { trpc } from "@/lib/trpc";
import { guestStore } from "./guestStore";

export type PublicUser = { id: number; email: string; displayName: string; role: "user" | "admin" };
export type ImportResult = { habits: number; habitLogs: number; journal: number; sleep: number };

export type DataApi = {
  mode: "guest" | "account";
  user: PublicUser | null;
  /** false trong lúc đang xác định phiên đăng nhập / tải dữ liệu lần đầu */
  ready: boolean;
  /** true khi đã đăng nhập nhưng không tải được dữ liệu tài khoản */
  loadError: boolean;
  /** Thử tải lại dữ liệu tài khoản sau khi lỗi. */
  retryLoad(): void;
  /** Ngày địa phương, tự cập nhật khi qua nửa đêm (bản gốc chốt cứng lúc tải trang). */
  today: string;
  bundle: Bundle;
  allowRegistration: boolean;
  saveJournal(i: JournalInput): Promise<JournalEntry>;
  removeJournal(id: string): Promise<void>;
  saveSleep(i: SleepInput): Promise<SleepLog>;
  removeSleep(date: string): Promise<void>;
  saveHabit(i: HabitInput): Promise<Habit>;
  archiveHabit(id: string, archived: boolean): Promise<void>;
  removeHabit(id: string): Promise<void>;
  setHabitCount(habitId: string, date: string, count: number): Promise<void>;
  saveSettings(s: Settings): Promise<void>;
  importBundle(b: BundleInput, mode: "merge" | "replace"): Promise<ImportResult>;
  wipe(): Promise<void>;
  /** Gọi sau khi đăng nhập/đăng xuất để tải lại phiên + dữ liệu. */
  refreshSession(): Promise<void>;
};

const Ctx = createContext<DataApi | null>(null);
export function useData(): DataApi {
  const v = useContext(Ctx);
  if (!v) throw new Error("useData phải nằm trong <DataProvider>");
  return v;
}

function useToday() {
  const [today, setToday] = useState(() => todayLocal());
  useEffect(() => {
    const tick = () => setToday(prev => { const t = todayLocal(); return t === prev ? prev : t; });
    const id = setInterval(tick, 20_000);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); window.removeEventListener("focus", tick); };
  }, []);
  return today;
}

export function DataProvider({ children }: { children: ReactNode }) {
  const utils = trpc.useUtils();
  const me = trpc.auth.me.useQuery(undefined, { staleTime: 60_000, retry: 1 });
  const cfg = trpc.auth.config.useQuery(undefined, { staleTime: 600_000 });
  const user = (me.data ?? null) as PublicUser | null;
  const guest = useSyncExternalStore(guestStore.subscribe, guestStore.get);
  const all = trpc.data.all.useQuery(undefined, { enabled: !!user, staleTime: 15_000 });
  const today = useToday();

  const mode: "guest" | "account" = user ? "account" : "guest";
  const bundle = user ? (all.data ?? emptyBundle()) : guest;
  // Nếu máy chủ không phản hồi (me lỗi), vẫn cho dùng chế độ khách thay vì treo màn hình tải.
  const ready = (!me.isLoading || me.isError) && (!user || all.isSuccess);
  // Đã đăng nhập nhưng tải dữ liệu tài khoản thất bại: trước đây màn hình "Đang tải…" treo mãi.
  const loadError = !!user && all.isError && !all.data;

  const refresh = useCallback(() => utils.data.all.invalidate(), [utils]);

  const mJournalSave = trpc.journal.save.useMutation();
  const mJournalRemove = trpc.journal.remove.useMutation();
  const mSleepSave = trpc.sleep.save.useMutation();
  const mSleepRemove = trpc.sleep.remove.useMutation();
  const mHabitSave = trpc.habits.save.useMutation();
  const mHabitArchive = trpc.habits.archive.useMutation();
  const mHabitRemove = trpc.habits.remove.useMutation();
  const mHabitCount = trpc.habits.setCount.useMutation();
  const mSettings = trpc.settings.save.useMutation();
  const mImport = trpc.data.import.useMutation();
  const mWipe = trpc.data.wipe.useMutation();

  // Các lần cập nhật số lần của thói quen chạy lần lượt, để bấm nhanh liên tiếp không bị đảo thứ tự trên đường truyền.
  const countQueue = useRef<Promise<unknown>>(Promise.resolve());
  const isAccount = !!user;

  const api = useMemo<DataApi>(() => ({
    mode, user, ready, loadError, today, bundle, allowRegistration: cfg.data?.allowRegistration ?? true,
    retryLoad() { void all.refetch(); },

    async saveJournal(i) { if (!isAccount) return guestStore.saveJournal(i); const r = await mJournalSave.mutateAsync(i); await refresh(); return r; },
    async removeJournal(id) { if (!isAccount) return guestStore.removeJournal(id); await mJournalRemove.mutateAsync({ id }); await refresh(); },
    async saveSleep(i) { if (!isAccount) return guestStore.saveSleep(i); const r = await mSleepSave.mutateAsync(i); await refresh(); return r; },
    async removeSleep(date) { if (!isAccount) return guestStore.removeSleep(date); await mSleepRemove.mutateAsync({ date }); await refresh(); },
    async saveHabit(i) { if (!isAccount) return guestStore.saveHabit(i); const r = await mHabitSave.mutateAsync(i); await refresh(); return r; },
    async archiveHabit(id, archived) { if (!isAccount) return guestStore.archiveHabit(id, archived); await mHabitArchive.mutateAsync({ id, archived }); await refresh(); },
    async removeHabit(id) { if (!isAccount) return guestStore.removeHabit(id); await mHabitRemove.mutateAsync({ id }); await refresh(); },

    async setHabitCount(habitId, date, count) {
      if (!isAccount) return guestStore.setHabitCount({ habitId, date, count });
      // Cập nhật lạc quan: giao diện đổi ngay, máy chủ theo sau.
      utils.data.all.setData(undefined, old => {
        if (!old) return old;
        const rest = old.habitLogs.filter(l => !(l.habitId === habitId && l.date === date));
        return { ...old, habitLogs: count > 0 ? [...rest, { habitId, date, count }] : rest };
      });
      const run = () => mHabitCount.mutateAsync({ habitId, date, count });
      const p = countQueue.current.then(run, run);
      countQueue.current = p.catch(() => undefined);
      try { await p; } catch (e) { await refresh(); throw e; }
    },

    async saveSettings(s) {
      if (!isAccount) return guestStore.saveSettings(s);
      utils.data.all.setData(undefined, old => (old ? { ...old, settings: s } : old));
      try { await mSettings.mutateAsync(s); } catch (e) { await refresh(); throw e; }
    },
    async importBundle(b, m) {
      if (!isAccount) return guestStore.importBundle(b, m);
      const r = await mImport.mutateAsync({ bundle: b, mode: m });
      await refresh();
      return r;
    },
    async wipe() { if (!isAccount) return guestStore.wipe(); await mWipe.mutateAsync({ confirm: "XOA" }); await refresh(); },
    async refreshSession() { await utils.auth.me.invalidate(); await utils.data.all.invalidate(); },
  }), [mode, user, ready, loadError, all.refetch, today, bundle, cfg.data, isAccount, utils, refresh, mJournalSave, mJournalRemove, mSleepSave, mSleepRemove, mHabitSave, mHabitArchive, mHabitRemove, mHabitCount, mSettings, mImport, mWipe]);

  // Áp giao diện sáng/tối từ cài đặt
  useEffect(() => {
    const t = bundle.settings.theme;
    if (t === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
    try { localStorage.setItem("wellnest-theme", JSON.stringify(t)); } catch { /* bỏ qua */ }
  }, [bundle.settings.theme]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
