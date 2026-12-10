import { useEffect, useMemo, useRef, useState } from "react";
import { addDays } from "@shared/dates";
import { moodMeta, MOODS, type Bundle, type JournalEntry } from "@shared/domain";
import { fmt1, fmtDuration, fmtPct } from "@shared/format";
import { countMap, habitStats, moodSummary, sleepSummary } from "@shared/insights";
import { HabitHeatmap } from "@/components/charts/HabitHeatmap";
import { BarRows } from "@/components/charts/BarRows";
import { RhythmChart } from "@/components/charts/RhythmChart";
import { Stat } from "@/components/ui";
import { rhythmDays } from "@/data/useDerived";
import { HabitGlyph } from "@/lib/icons";
import { trpc } from "@/lib/trpc";
import type { ShareSnapshot } from "../../../server/routers/share";

/** Trang công khai, chỉ đọc. Không nằm trong DataProvider nên không chạm vào dữ liệu hay phiên đăng nhập của người xem. */
export default function SharedView({ token }: { token: string }) {
  const view = trpc.share.view.useMutation();
  const fired = useRef(false);

  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots"; meta.content = "noindex,nofollow";
    document.head.appendChild(meta);
    const prev = document.title;
    document.title = "Bản chia sẻ · WellNest";
    return () => { meta.remove(); document.title = prev; };
  }, []);
  useEffect(() => {
    if (!token || fired.current) return;
    fired.current = true; // StrictMode gọi effect hai lần – tránh đếm lượt xem đôi
    view.mutate({ token });
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = view.data;
  return (
    <div className="paper min-h-screen">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <p className="hand text-lg text-ink-2">WellNest · bản chia sẻ chỉ đọc</p>
        {view.isPending || view.isIdle ? <p className="mt-6 text-ink-2" role="status">Đang mở…</p>
          : view.isError ? <Unavailable msg="Không tải được bản chia sẻ. Hãy thử lại sau ít phút." />
          : !data?.available ? <Unavailable msg="Liên kết này đã hết hạn, đã bị thu hồi hoặc không tồn tại." />
          : <Content label={data.label} expiresAt={new Date(data.expiresAt)} snap={data.snapshot} />}
      </div>
    </div>
  );
}

function Unavailable({ msg }: { msg: string }) {
  return <div className="sheet mt-6 p-8 text-center"><p className="hand text-2xl">Không mở được</p><p className="mt-2 text-ink-2">{msg}</p></div>;
}

function Content({ label, expiresAt, snap }: { label: string; expiresAt: Date; snap: ShareSnapshot }) {
  const bundle = useMemo<Bundle>(() => {
    const journal: JournalEntry[] = snap.journal.map((e, i) => ({ id: `s${i}`, date: e.date, kind: e.kind, title: e.title, body: e.body, mood: moodMeta(e.mood)?.key ?? null, energy: null, stress: null, tags: e.tags, createdAt: e.date }));
    return {
      version: 2,
      settings: { sleepGoalHours: snap.sleepGoalHours, theme: "system", weekStartsOn: 1, quietHours: { enabled: false, start: "22:30", end: "07:00" }, reminders: { water: { enabled: false, intervalMin: 120 }, habits: { enabled: false, time: "20:30" }, sleep: { enabled: false, time: "22:00" } } },
      habits: snap.habits.map((h, i) => ({ ...h, icon: h.icon as never, sortOrder: i, archived: false })),
      habitLogs: snap.habitLogs, journal,
      sleep: snap.sleep.map((s, i) => ({ id: `z${i}`, ...s, note: "" })),
    } as unknown as Bundle;
  }, [snap]);

  const today = snap.today;
  const from = addDays(today, -(snap.rangeDays - 1));
  const goalMin = Math.round(snap.sleepGoalHours * 60);
  const counts = useMemo(() => countMap(bundle.habitLogs), [bundle.habitLogs]);
  const sl = useMemo(() => sleepSummary(bundle.sleep, from, today, goalMin), [bundle.sleep, from, today, goalMin]);
  const ms = useMemo(() => moodSummary(bundle.journal, from, today), [bundle.journal, from, today]);
  const stats = useMemo(() => habitStats(bundle, from, today, today), [bundle, from, today]);
  const days = useMemo(() => rhythmDays(bundle, today, snap.rangeDays), [bundle, today, snap.rangeDays]);
  const notes = snap.includeJournalText ? [...snap.journal].filter(e => e.title || e.body).sort((a, b) => b.date.localeCompare(a.date)) : [];
  const hasSleep = snap.sleep.length > 0;
  const hasMood = snap.journal.some(e => e.mood);

  return (
    <div className="mt-2 space-y-5">
      <header>
        <h1 className="hand text-3xl">{label}</h1>
        <p className="text-ink-2">{snap.rangeDays} ngày gần nhất tính đến {today.split("-").reverse().join("/")} · tạo lúc {new Date(snap.generatedAt).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })} · mở được đến {expiresAt.toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}</p>
        <p className="hint mt-1">Đây là dữ liệu tự ghi của người dùng, không phải chẩn đoán hay kết luận y tế.</p>
      </header>

      {(hasSleep || hasMood) && (
        <section className="sheet grid grid-cols-2 gap-5 p-5 sm:grid-cols-4" aria-label="Tóm tắt">
          {hasSleep && <><Stat label="Ngủ trung bình" value={sl.avgMin != null ? fmtDuration(sl.avgMin) : "–"} note={`${sl.nights} đêm đã ghi`} /><Stat label="Giờ đi ngủ" value={sl.avgBedtime ?? "–"} note={sl.bedtimeSdMin != null ? `lệch ±${Math.round(sl.bedtimeSdMin)} phút` : undefined} /></>}
          {hasMood && <Stat label="Tâm trạng TB" value={ms.avg != null ? `${fmt1(ms.avg)}/5` : "–"} note={`${ms.days} ngày có ghi`} />}
          {hasSleep && <Stat label="Đạt mục tiêu ngủ" value={sl.goalHitRate != null ? fmtPct(sl.goalHitRate) : "–"} note={`mục tiêu ${fmt1(snap.sleepGoalHours)} giờ`} />}
        </section>
      )}

      {(hasSleep || hasMood) && <section className="sheet p-5"><h2 className="hand text-xl">Giấc ngủ và tâm trạng</h2><RhythmChart days={days} goalMin={goalMin} /></section>}

      {hasMood && (
        <section className="sheet p-5"><h2 className="hand text-xl">Cảm xúc đã ghi</h2>
          <div className="mt-3"><BarRows rows={MOODS.map(m => ({ label: `${m.emoji} ${m.label}`, value: ms.counts[m.key] ?? 0 }))} max={Math.max(1, ...MOODS.map(m => ms.counts[m.key] ?? 0))} format={v => `${v} ngày`} /></div>
        </section>
      )}

      {stats.length > 0 && (
        <section className="space-y-4" aria-label="Thói quen">
          {stats.map(s => (
            <div key={s.habit.id} className="sheet p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${s.habit.color} 16%, var(--surface))`, color: s.habit.color }}><HabitGlyph icon={s.habit.icon} className="h-5 w-5" /></span>
                <div><h2 className="font-semibold">{s.habit.name}</h2><p className="hint">{s.rate != null ? `Hoàn thành ${fmtPct(s.rate)} số ngày theo lịch` : "Chưa có ngày theo lịch"} · chuỗi hiện tại {s.current} ngày</p></div>
              </div>
              <div className="mt-3 overflow-x-auto"><HabitHeatmap habit={s.habit} counts={counts} today={today} weeks={Math.min(13, Math.ceil(snap.rangeDays / 7) + 1)} weekStartsOn={1} /></div>
            </div>
          ))}
        </section>
      )}

      {notes.length > 0 && (
        <section className="sheet p-5"><h2 className="hand text-xl">Nhật ký</h2>
          <ul className="ruled mt-2">
            {notes.map((e, i) => (
              <li key={i} className="py-3">
                <p className="text-sm text-ink-2">{e.date.split("-").reverse().join("/")} {moodMeta(e.mood)?.emoji}</p>
                {e.title && <p className="font-medium">{e.title}</p>}
                {e.body && <p className="whitespace-pre-wrap text-[0.95rem]">{e.body}</p>}
                {e.tags.length > 0 && <p className="hint">{e.tags.map(t => `#${t}`).join(" ")}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
