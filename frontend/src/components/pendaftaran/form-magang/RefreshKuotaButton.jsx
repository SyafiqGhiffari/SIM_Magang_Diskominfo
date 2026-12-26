import { useEffect, useRef, useState } from "react";
import { RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { toastError, toastSuccess } from "../../../utils/swal";

const formatJamWIB = (value) => {
  if (!value) return "";
  const dt = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

const RefreshKuotaButton = ({
  dk,
  refreshBidang,
  lastUpdated = null,
  label = "Muat Ulang Kuota",
}) => {
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: "ok" | "err", text: string }
  const feedbackTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  if (!refreshBidang) return null;

  const handleClick = async () => {
    if (refreshing) return;
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    setRefreshing(true);
    setFeedback(null);

    const startedAt = Date.now();
    let ok = true;
    try {
      const res = await refreshBidang(true);
      if (res === false) ok = false;
    } catch {
      ok = false;
    }

    const elapsed = Date.now() - startedAt;
    if (elapsed < 450) {
      await new Promise((resolve) => setTimeout(resolve, 450 - elapsed));
    }

    setRefreshing(false);
    const jam = formatJamWIB(new Date());

    if (ok) {
      setFeedback({ type: "ok", text: `Data kuota terbaru (${jam})` });
      toastSuccess("Data kuota bidang terbaru berhasil dimuat");
    } else {
      setFeedback({ type: "err", text: "Gagal memperbarui kuota" });
      toastError("Gagal memuat ulang data kuota. Periksa koneksi Anda.");
    }

    feedbackTimerRef.current = setTimeout(() => {
      setFeedback(null);
    }, 5000);
  };

  const timeText = formatJamWIB(lastUpdated);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={refreshing}
        title="Muat ulang sisa kuota bidang terbaru dari server"
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10.5px] font-bold transition-all cursor-pointer disabled:opacity-80 disabled:cursor-wait ${
          dk
            ? "bg-white/5 text-sky-400 hover:bg-white/10 border border-white/10"
            : "bg-sky-50 text-[#004F9F] hover:bg-sky-100 border border-sky-200/70"
        }`}
      >
        <RefreshCw className={`w-3 h-3 shrink-0 ${refreshing ? "animate-spin text-[#00A5EC]" : ""}`} />
        <span>{refreshing ? "Memuat ulang..." : label}</span>
      </button>

      {refreshing ? (
        <span className={`inline-flex items-center gap-1 text-[10px] font-semibold ${dk ? "text-sky-300" : "text-[#004F9F]"}`}>
          <span className="h-1.5 w-1.5 rounded-full bg-[#00A5EC] animate-ping" />
          Memeriksa server...
        </span>
      ) : feedback ? (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold animate-[fadeslide_0.2s_ease-out] ${
            feedback.type === "ok"
              ? dk
                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/25"
                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : dk
                ? "bg-red-500/15 text-red-400 border border-red-500/25"
                : "bg-red-50 text-red-600 border border-red-200"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="w-3 h-3 shrink-0" />
          ) : (
            <AlertCircle className="w-3 h-3 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </span>
      ) : timeText ? (
        <span className={`inline-flex items-center gap-1 text-[10px] font-medium ${dk ? "text-slate-400" : "text-slate-500"}`}>
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Diperbarui {timeText}
        </span>
      ) : null}
    </div>
  );
};

export default RefreshKuotaButton;
