/**
 * Kho dữ liệu cho chế độ KHÁCH: toàn bộ nằm trong localStorage của trình duyệt.
 * Cùng quy tắc nghiệp vụ với máy chủ (xem server/routers/records.ts) để người dùng
 * chuyển từ khách sang tài khoản không thấy hành vi khác đi.
 */
import { sleepDurationMin } from "@shared/dates";
import {
  bundleSchema, defaultHabits, emptyBundle, habitCountInput, habitInput, journalInput, settingsSchema, sleepInput,
  type Bundle, type BundleInput, type Habit, type HabitInput, type JournalEntry, type JournalInput, type Settings, type SleepInput, type SleepLog,
} from "@shared/domain";

export const GUEST_KEY = "wellnest-guest-v2";
const MAX_HABITS = 30;

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function createGuestStore(storage: StorageLike | null) {
  let persistFailed = false;
  const listeners = new Set<() => void>();

  const seed = (): Bundle => ({ ...emptyBundle(), habits: defaultHabits().map(h => ({ ...h, id: newId() })) });

  function load(): Bundle {
    try {
      const raw = storage?.getItem(GUEST_KEY);
      if (raw) {
        const v = JSON.parse(raw) as Partial<Bundle>;
        if (v && v.version === 2 && Array.isArray(v.habits) && Array.isArray(v.journal) && Array.isArray(v.sleep) && Array.isArray(v.habitLogs)) {
          return { ...(v as Bundle), settings: settingsSchema.parse(v.settings ?? {}) };
        }
      }
    } catch {
      /* dữ liệu hỏng → bắt đầu mới, không làm sập ứng dụng */
    }
    return seed();
  }

  let state = load();
  const commit = (next: Bundle) => {
    state = next;
    try {
      storage?.setItem(GUEST_KEY, JSON.stringify(next));
      persistFailed = false;
    } catch {
      persistFailed = true; // chế độ riêng tư / hết dung lượng: vẫn chạy được trong phiên này
    }
    listeners.forEach(l => l());
  };

  const get = () => state;
  const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

  /** Có dữ liệu do người dùng ghi (không tính thói quen mặc định)? */
  const hasUserData = () => state.journal.length + state.sleep.length + state.habitLogs.length > 0;

  /* ───── Nhật ký ───── */
  function saveJournal(input: JournalInput): JournalEntry {
    const v = journalInput.parse(input);
    const base = { date: v.date, kind: v.kind, title: v.title, body: v.body, mood: v.mood, energy: v.energy, stress: v.stress, tags: v.tags };
    let id = v.id;
    if (!id && v.kind === "checkin") id = state.journal.find(e => e.kind === "checkin" && e.date === v.date)?.id;
    let entry: JournalEntry;
    if (id) {
      const old = state.journal.find(e => e.id === id);
      if (!old) throw new Error("Không tìm thấy mục nhật ký");
      entry = { ...old, ...base };
      commit({ ...state, journal: state.journal.map(e => (e.id === id ? entry : e)) });
    } else {
      entry = { id: newId(), createdAt: new Date().toISOString(), ...base };
      commit({ ...state, journal: [entry, ...state.journal] });
    }
    return entry;
  }
  const removeJournal = (id: string) => commit({ ...state, journal: state.journal.filter(e => e.id !== id) });

  /* ───── Giấc ngủ ───── */
  function saveSleep(input: SleepInput): SleepLog {
    const v = sleepInput.parse(input);
    if (v.bedtime === v.wakeTime) throw new Error("Giờ đi ngủ và giờ thức dậy không được trùng nhau");
    const durationMin = sleepDurationMin(v.bedtime, v.wakeTime);
    if (durationMin > 16 * 60) throw new Error("Thời lượng ngủ vượt quá 16 giờ – hãy kiểm tra lại giờ nhập");
    const existing = state.sleep.find(s => s.date === v.date);
    const log: SleepLog = { id: existing?.id ?? newId(), date: v.date, bedtime: v.bedtime, wakeTime: v.wakeTime, durationMin, quality: v.quality, note: v.note };
    commit({ ...state, sleep: existing ? state.sleep.map(s => (s.date === v.date ? log : s)) : [log, ...state.sleep] });
    return log;
  }
  const removeSleep = (date: string) => commit({ ...state, sleep: state.sleep.filter(s => s.date !== date) });

  /* ───── Thói quen ───── */
  function saveHabit(input: HabitInput): Habit {
    const v = habitInput.parse(input);
    const { id, ...rest } = v;
    if (id) {
      const old = state.habits.find(h => h.id === id);
      if (!old) throw new Error("Không tìm thấy thói quen");
      const habit: Habit = { ...old, ...rest };
      commit({ ...state, habits: state.habits.map(h => (h.id === id ? habit : h)) });
      return habit;
    }
    if (state.habits.filter(h => !h.archived).length >= MAX_HABITS) throw new Error(`Tối đa ${MAX_HABITS} thói quen. Hãy lưu trữ bớt thói quen cũ.`);
    const habit: Habit = { id: newId(), ...rest, sortOrder: state.habits.reduce((m, h) => Math.max(m, h.sortOrder), -1) + 1, archived: false };
    commit({ ...state, habits: [...state.habits, habit] });
    return habit;
  }
  const archiveHabit = (id: string, archived: boolean) => commit({ ...state, habits: state.habits.map(h => (h.id === id ? { ...h, archived } : h)) });
  const removeHabit = (id: string) => commit({ ...state, habits: state.habits.filter(h => h.id !== id), habitLogs: state.habitLogs.filter(l => l.habitId !== id) });
  function setHabitCount(input: { habitId: string; date: string; count: number }) {
    const v = habitCountInput.parse(input);
    if (!state.habits.some(h => h.id === v.habitId)) throw new Error("Không tìm thấy thói quen");
    const rest = state.habitLogs.filter(l => !(l.habitId === v.habitId && l.date === v.date));
    commit({ ...state, habitLogs: v.count > 0 ? [...rest, { habitId: v.habitId, date: v.date, count: v.count }] : rest });
  }

  const saveSettings = (s: Settings) => commit({ ...state, settings: settingsSchema.parse(s) });

  /* ───── Nhập / xóa ───── */
  function importBundle(raw: BundleInput, mode: "merge" | "replace") {
    const input = bundleSchema.parse(raw);
    const base: Bundle = mode === "replace" ? { ...emptyBundle(), settings: input.settings ?? state.settings } : { ...state };
    const habits = [...base.habits];
    const idMap = new Map<string, string>();
    let added = 0;
    for (const h of input.habits) {
      let found = habits.find(x => x.name.trim().toLowerCase() === h.name.trim().toLowerCase());
      if (!found) {
        found = { id: newId(), name: h.name, icon: h.icon, color: h.color, unit: h.unit, target: h.target, step: h.step, days: h.days, sortOrder: habits.reduce((m, x) => Math.max(m, x.sortOrder), -1) + 1, archived: h.archived };
        habits.push(found);
        added++;
      }
      idMap.set(h.id, found.id);
    }
    const logs = new Map(base.habitLogs.map(l => [`${l.habitId}|${l.date}`, l]));
    let logCount = 0;
    for (const l of input.habitLogs) {
      const hid = idMap.get(l.habitId);
      if (!hid || l.count <= 0) continue;
      const key = `${hid}|${l.date}`;
      logs.set(key, { habitId: hid, date: l.date, count: Math.max(l.count, logs.get(key)?.count ?? 0) });
      logCount++;
    }
    const seen = new Set(base.journal.map(e => `${e.date}|${e.kind}|${e.title}|${e.body}`));
    const journal = [...base.journal];
    let jCount = 0;
    for (const e of input.journal) {
      const k = `${e.date}|${e.kind}|${e.title.trim()}|${e.body}`;
      if (seen.has(k)) continue;
      seen.add(k);
      journal.push({ id: newId(), createdAt: new Date().toISOString(), date: e.date, kind: e.kind, title: e.title.trim(), body: e.body, mood: e.mood, energy: e.energy, stress: e.stress, tags: [...new Set(e.tags.map(t => t.trim().replace(/^#/, "").toLowerCase()).filter(Boolean))].slice(0, 8) });
      jCount++;
    }
    const sleep = [...base.sleep];
    let sCount = 0;
    for (const s of input.sleep) {
      const d = s.bedtime === s.wakeTime ? 0 : sleepDurationMin(s.bedtime, s.wakeTime);
      if (d <= 0 || d > 16 * 60) continue;
      const i = sleep.findIndex(x => x.date === s.date);
      const row: SleepLog = { id: i >= 0 ? sleep[i].id : newId(), date: s.date, bedtime: s.bedtime, wakeTime: s.wakeTime, durationMin: d, quality: s.quality, note: s.note };
      if (i < 0) { sleep.push(row); sCount++; } else if (mode === "replace") sleep[i] = row;
    }
    commit({ version: 2, settings: base.settings, habits, habitLogs: [...logs.values()], journal, sleep });
    return { habits: added, habitLogs: logCount, journal: jCount, sleep: sCount };
  }

  const wipe = () => commit({ ...emptyBundle(), settings: state.settings });
  /** Sau khi đã chuyển dữ liệu lên tài khoản. */
  const reset = () => { commit(seed()); };

  return { get, subscribe, hasUserData, saveJournal, removeJournal, saveSleep, removeSleep, saveHabit, archiveHabit, removeHabit, setHabitCount, saveSettings, importBundle, wipe, reset, persistFailed: () => persistFailed };
}

export type GuestStore = ReturnType<typeof createGuestStore>;
export const guestStore = createGuestStore(typeof localStorage !== "undefined" ? localStorage : null);
