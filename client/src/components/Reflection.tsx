import { Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { buildDigest, localReflection } from "@shared/insights";
import { useData } from "@/data/DataProvider";
import { errMsg } from "@/lib/errors";
import { trpc } from "@/lib/trpc";
import { MiniMarkdown } from "./ui";

/** Bản nhìn lại: luôn có bản tóm tắt cục bộ (không gửi dữ liệu đi đâu); AI là tùy chọn và chỉ chạy khi người dùng bấm. */
export function Reflection({ days }: { days: 7 | 30 | 90 }) {
  const { bundle, today, mode } = useData();
  const digest = useMemo(() => buildDigest(bundle, today, days), [bundle, today, days]);
  const local = useMemo(() => localReflection(digest), [digest]);
  const status = trpc.ai.status.useQuery(undefined, { enabled: mode === "account", staleTime: 30_000 });
  const utils = trpc.useUtils();
  const reflect = trpc.ai.reflect.useMutation();
  const [aiText, setAiText] = useState<{ content: string; days: number; at: Date } | null>(null);
  const aiOn = mode === "account" && status.data?.configured && days !== 90;

  async function run() {
    try {
      const r = await reflect.mutateAsync({ today, days: days as 7 | 30 });
      setAiText({ content: r.content, days, at: new Date(r.createdAt) });
      void utils.ai.status.invalidate();
      void utils.ai.history.invalidate();
    } catch (e) { toast.error(errMsg(e)); }
  }
  const shown = aiText && aiText.days === days ? aiText : null;

  return (
    <section className="sheet p-5" aria-labelledby="refl-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="refl-title" className="hand text-xl">Nhìn lại {days === 7 ? "tuần này" : `${days} ngày qua`}</h2>
        {aiOn && (
          <button type="button" className="btn btn-sm" onClick={run} disabled={reflect.isPending || (status.data?.remaining ?? 0) <= 0}>
            <Sparkles size={16} aria-hidden /> {reflect.isPending ? "AI đang viết…" : "Nhờ AI viết lại"}
          </button>
        )}
      </div>
      <div className="mt-3">
        {shown ? (
          <>
            <MiniMarkdown text={shown.content} />
            <p className="hint mt-3">Do AI viết lúc {shown.at.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}. Chỉ là gợi ý tham khảo, không thay thế tư vấn y tế. <button className="underline" onClick={() => setAiText(null)}>Xem bản tóm tắt gốc</button></p>
          </>
        ) : (
          <MiniMarkdown text={local} />
        )}
      </div>
      {aiOn && !shown && (
        <p className="hint mt-3">
          Bản trên được tính ngay trên thiết bị của bạn. “Nhờ AI viết lại” sẽ gửi số liệu tổng hợp và vài mục nhật ký gần đây tới dịch vụ AI mà máy chủ này cấu hình · còn {status.data?.remaining ?? 0}/{status.data?.dailyLimit} lượt trong 24 giờ.
        </p>
      )}
    </section>
  );
}
