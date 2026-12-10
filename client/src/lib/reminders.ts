import { useEffect } from "react";
import { toast } from "sonner";
import { inQuietHours, timeToMin } from "@shared/dates";
import { countMap, countOf, isDone, scheduledOn } from "@shared/insights";
import { useData } from "@/data/DataProvider";

const LS = (k: string) => `wellnest-reminder-${k}`;
const read = (k: string) => { try { return localStorage.getItem(LS(k)); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(LS(k), v); } catch { /* bỏ qua */ } };

export const notificationsSupported = () => typeof Notification !== "undefined";

export async function askNotificationPermission(): Promise<NotificationPermission | "unsupported"> {
  if (!notificationsSupported()) return "unsupported";
  if (Notification.permission !== "default") return Notification.permission;
  return Notification.requestPermission();
}

async function notify(title: string, body: string, tag: string) {
  // Luôn có toast trong trang; thêm thông báo hệ thống nếu người dùng đã cho phép.
  toast(title, { description: body });
  if (!notificationsSupported() || Notification.permission !== "granted" || document.visibilityState === "visible") return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, { body, tag, icon: "/favicon.svg" });
    else new Notification(title, { body, tag, icon: "/favicon.svg" });
  } catch { /* bỏ qua */ }
}

/** Nhắc nhở chạy khi trang đang mở: uống nước, hoàn thành thói quen, giờ chuẩn bị đi ngủ. */
export function useReminders() {
  const { bundle, today, ready } = useData();
  const { settings, habits, habitLogs } = bundle;

  useEffect(() => {
    if (!ready) return;
    const { water, habits: hr, sleep } = settings.reminders;
    if (!water.enabled && !hr.enabled && !sleep.enabled) return;

    const tick = () => {
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const quiet = settings.quietHours.enabled && inQuietHours(nowMin, settings.quietHours.start, settings.quietHours.end);
      const counts = countMap(habitLogs);
      const active = habits.filter(h => !h.archived);

      if (water.enabled && !quiet) {
        const waterHabit = active.find(h => h.icon === "drop" && scheduledOn(h, today));
        const done = waterHabit ? isDone(waterHabit, countOf(counts, waterHabit.id, today)) : false;
        const last = Number(read("water") ?? 0);
        if (waterHabit && !done && Date.now() - last >= water.intervalMin * 60_000) {
          write("water", String(Date.now()));
          void notify("Uống một cốc nước nhé", `Hôm nay bạn mới uống ${countOf(counts, waterHabit.id, today)}/${waterHabit.target} ${waterHabit.unit}.`, "water");
        }
      }
      if (hr.enabled && !quiet && nowMin >= timeToMin(hr.time) && nowMin < timeToMin(hr.time) + 60 && read("habits") !== today) {
        const left = active.filter(h => scheduledOn(h, today) && !isDone(h, countOf(counts, h.id, today)));
        write("habits", today);
        if (left.length) void notify("Còn vài thói quen hôm nay", left.slice(0, 3).map(h => h.name).join(", ") + (left.length > 3 ? "…" : ""), "habits");
      }
      // Nhắc chuẩn bị đi ngủ thì không bị chặn bởi giờ yên tĩnh (nó vốn ở ngay trước giờ đó).
      if (sleep.enabled && nowMin >= timeToMin(sleep.time) && nowMin < timeToMin(sleep.time) + 30 && read("sleep") !== today) {
        write("sleep", today);
        void notify("Sắp đến giờ nghỉ rồi", "Tắt bớt màn hình và chuẩn bị đi ngủ để đủ giấc.", "sleep");
      }
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [ready, settings, habits, habitLogs, today]);
}
