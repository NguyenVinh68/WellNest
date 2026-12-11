import { useRef, type CSSProperties, type ReactNode } from "react";
import { Link } from "wouter";
import { MOODS } from "@shared/domain";
import { useStoryProgress } from "@/lib/motion";
import { trpc } from "@/lib/trpc";
import "@/styles/story.css";

/**
 * Trang kể chuyện: một ngày trong cuốn sổ, kể bằng cuộn trang.
 * Khung sân khấu (sticky) đứng yên, các cảnh lần lượt hiện ra; trời đi từ sáng → trưa → tối → đêm → sáng hôm sau.
 * Mọi chuyển động lấy từ biến CSS --p / --q / --night do useStoryProgress đặt (xem story.css).
 */

type Scene = { time: string; title: string; body: string; art: ReactNode };

const v = (o: Record<string, string | number>) => o as CSSProperties;

function Words({ text }: { text: string }) {
  return (
    <>
      {text.split(" ").map((w, i, all) => (
        <span key={i} aria-hidden>
          <span className="tr-word"><span style={v({ "--i": i })}>{w}</span></span>{i < all.length - 1 ? " " : ""}
        </span>
      ))}
    </>
  );
}

/* ───── Tranh minh hoạ cho từng cảnh: chỉ SVG/HTML + biến CSS, không ảnh ───── */

function CoverArt() {
  return (
    <div className="st-cover" aria-hidden>
      <div className="st-cover-page">
        <span className="hand st-cover-date">Thứ hai</span>
        <svg viewBox="0 0 220 40" className="st-ink"><path pathLength={1} d="M6 26 C 40 10, 70 34, 104 20 S 170 8, 214 22" /></svg>
      </div>
      <div className="st-cover-lid"><span className="hand">WellNest</span></div>
    </div>
  );
}

function MoodArt() {
  return (
    <div className="st-moods" aria-hidden>
      {MOODS.map((m, i) => (
        <span key={m.key} className={`chip st-mood ${m.key === "binhyen" ? "is-picked" : ""}`} style={v({ "--k": i })}>
          <span className="text-xl">{m.emoji}</span>{m.label}
          {m.key === "binhyen" && <svg className="st-circle" viewBox="0 0 120 50" preserveAspectRatio="none"><path pathLength={1} d="M14 30 C 4 10, 60 2, 100 10 S 122 40, 70 46 S 6 44, 20 18" /></svg>}
        </span>
      ))}
    </div>
  );
}

function HabitArt() {
  return (
    <div className="st-habit" aria-hidden>
      <div className="st-cups">
        {Array.from({ length: 8 }, (_, k) => (
          <svg key={k} viewBox="0 0 40 52" className="st-cup" style={v({ "--k": k })}>
            <clipPath id={`cup-${k}`}><path d="M6 6 L34 6 L30 48 L10 48 Z" /></clipPath>
            <rect className="st-water" x="0" y="0" width="40" height="52" clipPath={`url(#cup-${k})`} />
            <path d="M6 6 L34 6 L30 48 L10 48 Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          </svg>
        ))}
      </div>
      <p className="st-count hand">Uống nước <span className="st-flame">🔥 6 ngày</span></p>
    </div>
  );
}

function JournalArt() {
  const lines = ["Chiều nay đi bộ quanh hồ,", "gió mát, đầu óc nhẹ hẳn.", "Mai thử ngủ sớm hơn chút."];
  return (
    <div className="st-journal" aria-hidden>
      {lines.map((l, k) => <p key={k} className="hand st-line" style={v({ "--k": k })}>{l}</p>)}
      <div className="st-tags"><span className="chip">#đi-bộ</span><span className="chip">#thư-giãn</span></div>
    </div>
  );
}

function SleepArt() {
  return (
    <div className="st-sleep" aria-hidden>
      {Array.from({ length: 9 }, (_, k) => <span key={k} className="st-star" style={v({ "--k": k, left: `${(k * 37) % 92 + 4}%`, top: `${(k * 23) % 50 + 4}%` })} />)}
      <div className="st-bar"><span className="st-bar-fill" /></div>
      <div className="st-bar-axis"><span>22:30</span><span className="hand st-dur">8 giờ</span><span>06:30</span></div>
    </div>
  );
}

function ReviewArt() {
  const week = [3, 2, 3, 4, 4, 5, 4];
  const days = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  return (
    <div className="st-review" aria-hidden>
      <div className="st-week">
        {week.map((s, k) => (
          <span key={k} className="st-day" style={v({ "--k": k, background: `var(--mood-${s})`, color: `var(--mood-ink-${s})` })}>{days[k]}</span>
        ))}
      </div>
      <p className="st-note"><span className="st-marker">Những ngày ngủ đủ 7 giờ, tâm trạng cao hơn rõ.</span> Đây chỉ là mối liên hệ trong dữ liệu của bạn, chưa chứng minh nguyên nhân.</p>
    </div>
  );
}

const SCENES: Scene[] = [
  { time: "06:30", title: "Sáng nay, bạn mở sổ.", body: "WellNest là cuốn sổ nhỏ cho ba câu hỏi mỗi ngày: bạn thấy thế nào, bạn đã làm gì cho mình, và đêm qua ngủ ra sao.", art: <CoverArt /> },
  { time: "07:00", title: "Một chạm cho cảm xúc.", body: "Không cần viết dài. Chọn một trong sáu cảm xúc, thêm mức năng lượng và căng thẳng nếu muốn.", art: <MoodArt /> },
  { time: "12:30", title: "Từng cốc nước cũng được tính.", body: "Thói quen đếm theo số lượng, lặp theo thứ trong tuần. Ngày nghỉ theo lịch không làm đứt chuỗi.", art: <HabitArt /> },
  { time: "18:00", title: "Vài dòng trước bữa tối.", body: "Viết bù cho ngày cũ, gắn #nhãn, rồi tìm lại bằng tiếng Việt không dấu.", art: <JournalArt /> },
  { time: "22:30", title: "Đèn tắt, sổ ghi giờ ngủ.", body: "Nhập giờ đi ngủ và giờ thức. WellNest tự tính thời lượng, độ đều và nợ ngủ.", art: <SleepArt /> },
  { time: "Chủ nhật", title: "Cuối tuần, trang sổ kể lại.", body: "Trang Nhìn lại nối các ngày thành nhận xét thận trọng: gợi ý để bạn suy ngẫm, không phải chẩn đoán.", art: <ReviewArt /> },
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ramp = (p: number, from: number, to: number) => clamp01((p - from) / (to - from));

/**
 * Bầu trời của câu chuyện, theo tiến độ cuộn p (6 cảnh, mỗi cảnh ≈ 0.167):
 *  --night  trời sập tối nhanh ở mép cảnh nhật ký → giấc ngủ (p ≈ 0.667), sáng lại khi sang cuối tuần (p ≈ 0.833).
 *           Chuyển trong 5% quãng cuộn để không có đoạn dài nền xám nhạt nhoà.
 *  --sun    0→1: mặt trời mọc ở cảnh đầu, lặn đúng lúc trời tối; sang cuối tuần mọc lại từ trái (một ngày mới).
 *  --moon   0→1: trăng đi qua bầu trời trong suốt cảnh đêm.
 */
const sky = (p: number) => ({
  "--night": ramp(p, 0.635, 0.685) * (1 - ramp(p, 0.83, 0.88)),
  "--sun": p < 0.75 ? ramp(p, 0, 0.68) : ramp(p, 0.83, 1.15),
  "--moon": ramp(p, 0.6, 0.9),
});

export default function Story() {
  const track = useRef<HTMLDivElement>(null);
  const active = useStoryProgress(track, SCENES.length, sky);
  // Trang này nằm ngoài DataProvider nên tự hỏi phiên đăng nhập; dùng chung bộ nhớ đệm auth.me với phần còn lại của app.
  // Đang tải (undefined) cũng coi như chưa biết → ẩn nút, tránh nút "Tạo tài khoản" hiện rồi biến mất với người đã đăng nhập.
  const me = trpc.auth.me.useQuery(undefined, { staleTime: 60_000, retry: 1 });
  const signedIn = me.data != null;
  const knownGuest = me.isSuccess && me.data == null;

  // Nút chấm bên phải: cuộn tới đầu khoảng của cảnh i (cộng nửa khoảng để cảnh đã hiện rõ).
  const jump = (i: number) => {
    const el = track.current;
    if (!el) return;
    const span = el.offsetHeight - innerHeight;
    scrollTo({ top: el.offsetTop + span * ((i + 0.55) / SCENES.length), behavior: "smooth" });
  };

  return (
    <div className="story">
      <a href="#story-end" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">Bỏ qua câu chuyện</a>

      <div ref={track} className="st-track" style={v({ "--n": SCENES.length })}>
        <div className="st-stage">
          <header className="st-top">
            <Link href="/" className="hand st-brand">WellNest</Link>
            <Link href="/" className="btn btn-sm">Mở sổ</Link>
          </header>
          {/* Bầu trời: mặt trời/mặt trăng đi theo vòng cung trên đầu trang */}
          <div className="st-sky" aria-hidden>
            <div className="st-orbit"><span className="st-sun" /><span className="st-moon" /></div>
          </div>
          <p className="st-clock hand" aria-live="polite">{SCENES[active].time}</p>

          {SCENES.map((s, i) => (
            <section key={i} data-scene={i} data-active={i === active || undefined} className="st-scene" aria-labelledby={`st-h-${i}`}>
              <div className="st-text">
                <p className="st-time hand">{s.time}</p>
                <h2 id={`st-h-${i}`} className="hand st-title" aria-label={s.title}><Words text={s.title} /></h2>
                <p className="st-body">{s.body}</p>
              </div>
              <div className="st-art sheet">{s.art}</div>
            </section>
          ))}

          <nav className="st-dots" aria-label="Các cảnh">
            {SCENES.map((s, i) => (
              <button key={i} type="button" onClick={() => jump(i)} aria-label={`${s.time}: ${s.title}`} aria-current={i === active || undefined} className="st-dot" />
            ))}
          </nav>
          {active === 0 && <p className="st-hint hint" aria-hidden>Cuộn để lật trang</p>}
        </div>
      </div>

      <section id="story-end" className="st-end paper">
        <h2 className="hand">Trang tiếp theo là của bạn.</h2>
        <p>{signedIn ? "Sổ của bạn đã sẵn sàng và được đồng bộ với tài khoản." : "Không cần tài khoản để bắt đầu. Dữ liệu nằm trên thiết bị này cho tới khi bạn chọn đồng bộ."}</p>
        <div className="st-cta">
          <Link href="/" className="btn btn-primary">Mở sổ</Link>
          {knownGuest && <Link href="/register" className="btn">Tạo tài khoản</Link>}
        </div>
      </section>
    </div>
  );
}
