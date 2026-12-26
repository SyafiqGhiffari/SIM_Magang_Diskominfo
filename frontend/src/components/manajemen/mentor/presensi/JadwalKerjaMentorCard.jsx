import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Building2,
  Home,
  Car,
  Save,
  RotateCcw,
  Lock,
  Loader2,
  CalendarOff,
  CalendarCheck,
  Clock,
  Users,
  MessageSquareText,
} from "lucide-react";
import { getJadwalModeKerjaMentor, simpanJadwalModeKerjaMentor } from "../../../../services/mentorService";
import { getFileUrl } from "../../../../utils/fileUrl";
import { toastError, toastSuccess } from "../../../../utils/swal";
import { TeamBadge } from "../../shared/TeamBadge";

const BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

const formatTglSingkat = (raw, withYear = false) => {
  if (!raw) return "-";
  const [y, m, d] = String(raw).slice(0, 10).split("-");
  if (!y || !m || !d) return raw;
  const bln = BULAN_SINGKAT[parseInt(m, 10) - 1] || m;
  return withYear ? `${parseInt(d, 10)} ${bln} ${y}` : `${parseInt(d, 10)} ${bln}`;
};

const MODE_META = {
  wfo: { label: "WFO", short: "WFO", icon: Building2 },
  wfh: { label: "WFH", short: "WFH", icon: Home },
  dinas_luar: { label: "Dinas Luar", short: "Dinas", icon: Car },
};

const getInisial = (name) => {
  if (!name) return "?";
  const parts = String(name).trim().split(/\s+/);
  return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
};

const AvatarMini = ({ nama, foto }) => {
  const [gagal, setGagal] = useState(false);
  const url = foto ? getFileUrl(foto) : null;
  if (url && !gagal) {
    return (
      <img
        src={url}
        alt={nama}
        onError={() => setGagal(true)}
        className="h-8 w-8 shrink-0 rounded-full object-cover ring-2 ring-slate-200 dark:ring-white/10"
      />
    );
  }
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0B1442] to-[#00A5EC] text-[10px] font-black text-white">
      {getInisial(nama)}
    </span>
  );
};

const JadwalKerjaMentorCard = ({ isDark = false, reloadKey = 0, onSaved }) => {
  const [open, setOpen] = useState(true);
  const [mingguOffset, setMingguOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState(null);
  const hasLoadedRef = useRef(false);
  const fetchSeqRef = useRef(0);
  // key: `${peserta_id}__${tanggal}` -> { peserta_id, tanggal, mode_kehadiran, catatan, gunakan_default }
  const [drafts, setDrafts] = useState({});
  const [editingNoteKey, setEditingNoteKey] = useState(null);

  const fetchJadwal = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    if (!hasLoadedRef.current) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    try {
      const res = await getJadwalModeKerjaMentor({ minggu_offset: mingguOffset });
      if (seq !== fetchSeqRef.current) return;
      setData(res.data?.data || null);
      hasLoadedRef.current = true;
      setDrafts({});
      setEditingNoteKey(null);
    } catch (err) {
      if (seq !== fetchSeqRef.current) return;
      toastError(err.response?.data?.message || "Gagal memuat jadwal mode kerja mingguan.");
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [mingguOffset]);

  useEffect(() => {
    const id = setTimeout(() => {
      fetchJadwal();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchJadwal, reloadKey]);

  const draftCount = Object.keys(drafts).length;

  const updateCell = (pesertaId, cell, nextVal) => {
    const key = `${pesertaId}__${cell.tanggal}`;
    setDrafts((prev) => {
      const next = { ...prev };
      const existing = prev[key];

      const targetDefault = Boolean(nextVal.gunakan_default);
      const targetMode = targetDefault ? "wfo" : (nextVal.mode_kehadiran || existing?.mode_kehadiran || cell.mode_kehadiran || "wfo");
      const targetCatatan = targetDefault ? "" : (nextVal.catatan !== undefined ? nextVal.catatan : (existing?.catatan ?? cell.catatan ?? ""));

      // Bila sama persis dengan kondisi tersimpan di server, hapus dari draft
      const sameDefault = targetDefault && !cell.terjadwal;
      const sameScheduled = !targetDefault && cell.terjadwal && targetMode === cell.mode_kehadiran && targetCatatan === (cell.catatan || "");
      if (sameDefault || sameScheduled) {
        delete next[key];
      } else {
        next[key] = {
          peserta_id: pesertaId,
          tanggal: cell.tanggal,
          mode_kehadiran: targetMode,
          catatan: targetCatatan,
          gunakan_default: targetDefault,
        };
      }
      return next;
    });
  };

  const handleSetRowWeek = (peserta, mode) => {
    (peserta.jadwal || []).forEach((cell) => {
      if (!cell.bisa_diubah) return;
      if (mode === "default") {
        updateCell(peserta.peserta_id, cell, { gunakan_default: true });
      } else {
        updateCell(peserta.peserta_id, cell, {
          gunakan_default: false,
          mode_kehadiran: mode,
          catatan: cell.catatan || "",
        });
      }
    });
  };

  const handleSimpan = async () => {
    const items = Object.values(drafts);
    if (items.length === 0) return;

    setSaving(true);
    try {
      await simpanJadwalModeKerjaMentor({ items });
      toastSuccess(`Jadwal mode kerja (${items.length} hari) berhasil disimpan.`);
      await fetchJadwal();
      window.dispatchEvent(new Event("sim_notifikasi_updated"));
      onSaved?.();
    } catch (err) {
      toastError(err.response?.data?.message || "Gagal menyimpan jadwal mode kerja.");
    } finally {
      setSaving(false);
    }
  };

  const hariList = data?.hari_list || [];
  const pesertaList = useMemo(() => data?.peserta_list || [], [data]);

  return (
    <div
      className={`rounded-2xl border shadow-xs overflow-hidden transition-colors ${
        isDark ? "border-white/10 bg-[#161b22]" : "border-slate-200/80 bg-white"
      }`}
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 px-3.5 sm:px-6 py-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <span className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#0B1442] to-[#00A5EC] text-white shadow-md">
            <CalendarRange className="w-4 h-4 sm:w-5 sm:h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className={`text-sm sm:text-base font-black ${isDark ? "text-slate-100" : "text-[#0B1442]"}`}>
                Jadwal Mode Kerja Mingguan
              </h3>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wider ${
                  isDark
                    ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                    : "bg-blue-50 text-[#004F9F] border border-blue-200"
                }`}
              >
                Opsional · Default WFO
              </span>
            </div>
            <p className="mt-0.5 text-[10px] sm:text-xs text-slate-400 leading-snug">
              Atur hari apa saja peserta melaksanakan WFO, WFH, atau Dinas Luar. Hari yang tidak diatur otomatis berstatus WFO kantor.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {refreshing && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[10px] font-bold animate-[fadeslide_0.2s_ease-out] ${
                isDark ? "bg-white/5 text-slate-400 ring-1 ring-white/10" : "bg-slate-50 text-slate-400 ring-1 ring-slate-200"
              }`}
            >
              <Loader2 className="w-3 h-3 animate-spin" /> Memuat
            </span>
          )}

          {/* Navigasi Minggu */}
          <div
            className={`inline-flex items-center rounded-xl border p-0.5 text-[11px] font-bold ${
              isDark ? "border-white/10 bg-white/5" : "border-slate-200 bg-slate-50"
            }`}
          >
            <button
              type="button"
              onClick={() => setMingguOffset((m) => m - 1)}
              className={`p-1.5 rounded-lg cursor-pointer transition-all duration-200 active:scale-90 ${
                isDark ? "hover:bg-white/10 text-slate-300" : "hover:bg-white text-slate-600"
              }`}
              title="Minggu Sebelumnya"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMingguOffset(0)}
              className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all duration-200 active:scale-95 ${
                mingguOffset === 0
                  ? "bg-[#0B1442] text-white shadow-xs"
                  : isDark
                  ? "text-slate-300 hover:text-white"
                  : "text-slate-600 hover:text-[#0B1442]"
              }`}
            >
              Minggu Ini
            </button>
            <button
              type="button"
              onClick={() => setMingguOffset(1)}
              className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all duration-200 active:scale-95 ${
                mingguOffset === 1
                  ? "bg-[#0B1442] text-white shadow-xs"
                  : isDark
                  ? "text-slate-300 hover:text-white"
                  : "text-slate-600 hover:text-[#0B1442]"
              }`}
            >
              Minggu Depan
            </button>
            <button
              type="button"
              onClick={() => setMingguOffset((m) => m + 1)}
              className={`p-1.5 rounded-lg cursor-pointer transition-all duration-200 active:scale-90 ${
                isDark ? "hover:bg-white/10 text-slate-300" : "hover:bg-white text-slate-600"
              }`}
              title="Minggu Berikutnya"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {data?.periode?.label && (
            <span
              key={data.periode.label}
              className={`inline-flex items-center rounded-xl border px-2.5 py-1.5 text-[11px] font-extrabold animate-[fadeslide_0.25s_ease-out] ${
                isDark ? "border-white/10 bg-white/5 text-slate-200" : "border-slate-200 bg-white text-[#0B1442]"
              }`}
            >
              {data.periode.label}
            </span>
          )}

          <button
            type="button"
            onClick={() => setOpen((p) => !p)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold cursor-pointer transition-all duration-200 active:scale-95 ${
              isDark
                ? "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>{open ? "Sembunyikan" : "Atur Jadwal"}</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
          </button>
        </div>
      </div>

      {/* Body Accordion dengan transisi smooth CSS Grid */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none"
        }`}
      >
        <div className="overflow-hidden min-h-0 border-t border-slate-100 dark:border-white/5">
          {loading ? (
            <div className="flex items-center justify-center py-10 gap-2 text-xs text-slate-400 animate-[fadeslide_0.25s_ease-out]">
              <Loader2 className="w-4 h-4 animate-spin text-[#00A5EC]" />
              <span>Memuat jadwal peserta bimbingan...</span>
            </div>
          ) : pesertaList.length === 0 ? (
            <div className="py-10 px-4 text-center animate-[fadeslide_0.3s_ease-out]">
              <Users className="w-7 h-7 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
              <p className={`text-xs font-bold ${isDark ? "text-slate-300" : "text-slate-600"}`}>
                Belum ada peserta bimbingan aktif pada periode minggu ini
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Coba geser navigasi minggu atau pastikan peserta sudah aktif di periode magangnya.
              </p>
            </div>
          ) : (
            <div className={`overflow-x-auto transition-opacity duration-200 ${refreshing ? "opacity-55 pointer-events-none" : "opacity-100"}`}>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className={`border-b ${isDark ? "border-white/10 bg-white/[0.02]" : "border-slate-100 bg-slate-50/70"}`}>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-slate-400 min-w-[210px]">
                      Peserta &amp; Ringkasan
                    </th>
                    {hariList.map((h) => (
                      <th
                        key={h.tanggal}
                        className={`px-2.5 py-3 text-center min-w-[148px] border-l transition-colors duration-200 ${
                          isDark ? "border-white/5" : "border-slate-100"
                        } ${h.is_hari_ini ? (isDark ? "bg-sky-500/10" : "bg-blue-50/60") : ""}`}
                      >
                        <div className="flex items-center justify-center gap-1.5 animate-[fadeslide_0.25s_ease-out]">
                          <span className={`text-[11px] font-black ${isDark ? "text-slate-100" : "text-[#0B1442]"}`}>
                            {h.hari}
                          </span>
                          {h.is_hari_ini && (
                            <span className="rounded-full bg-[#00A5EC] px-1.5 py-0.2 text-[8px] font-black uppercase text-white">
                              Hari Ini
                            </span>
                          )}
                          {!h.hari_kerja && (
                            <span className="rounded-full bg-rose-500/15 text-rose-500 px-1.5 py-0.2 text-[8px] font-black uppercase">
                              Libur
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] font-semibold text-slate-400 mt-0.5 animate-[fadeslide_0.25s_ease-out]">
                          {h.tanggal_label}
                        </p>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? "divide-white/5" : "divide-slate-100"}`}>
                  {pesertaList.map((p, rowIdx) => {
                    // Hitung ringkasan langsung dari gabungan server + draft
                    let wfoCnt = 0;
                    let wfhCnt = 0;
                    let dlCnt = 0;
                    let customCnt = 0;
                    (p.jadwal || []).forEach((cell) => {
                      const d = drafts[`${p.peserta_id}__${cell.tanggal}`];
                      const effDefault = d ? d.gunakan_default : !cell.terjadwal;
                      const effMode = d ? (d.gunakan_default ? "wfo" : d.mode_kehadiran) : cell.mode_kehadiran;
                      if (!effDefault) customCnt++;
                      if (cell.hari_kerja && cell.dalam_periode && cell.presensi_status !== "izin" && cell.presensi_status !== "sakit") {
                        if (effMode === "wfh") wfhCnt++;
                        else if (effMode === "dinas_luar") dlCnt++;
                        else wfoCnt++;
                      }
                    });
                    const adaEditable = (p.jadwal || []).some((c) => c.bisa_diubah);

                    return (
                      <tr
                        key={`${data?.periode?.dari || "w"}-${p.peserta_id}`}
                        className={`animate-[fadeslide_0.3s_ease-out] transition-colors ${isDark ? "hover:bg-white/[0.02]" : "hover:bg-slate-50/50"}`}
                        style={{ animationDelay: `${rowIdx * 40}ms`, animationFillMode: "backwards" }}
                      >
                        <td className="px-4 py-3 align-top">
                          <div className="flex items-start gap-2.5">
                            <AvatarMini nama={p.nama} foto={p.foto_peserta || p.foto_profil} />
                            <div className="min-w-0 flex-1">
                              <p className={`text-xs font-extrabold truncate ${isDark ? "text-slate-100" : "text-[#0B1442]"}`}>
                                {p.nama}
                              </p>
                              {p.kelompok_id && (
                                <div className="mt-0.5">
                                  <TeamBadge item={p} isDark={isDark} showRole size="xs" />
                                </div>
                              )}
                              <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                {p.institusi || p.bidang || "Peserta Magang"}
                              </p>
                              {(p.tanggal_mulai || p.tanggal_selesai) && (
                                <p className="text-[9.5px] font-semibold text-slate-400 dark:text-slate-500 mt-0.5">
                                  Periode: {formatTglSingkat(p.tanggal_mulai)} – {formatTglSingkat(p.tanggal_selesai, true)}
                                </p>
                              )}

                              {/* Ringkasan hitung otomatis pekan terpilih */}
                              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${isDark ? "bg-emerald-500/15 text-emerald-300" : "bg-emerald-50 text-emerald-700"}`}>
                                  {wfoCnt}× WFO
                                </span>
                                {wfhCnt > 0 && (
                                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${isDark ? "bg-sky-500/15 text-sky-300" : "bg-sky-50 text-sky-700"}`}>
                                    {wfhCnt}× WFH
                                  </span>
                                )}
                                {dlCnt > 0 && (
                                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${isDark ? "bg-indigo-500/15 text-indigo-300" : "bg-indigo-50 text-indigo-700"}`}>
                                    {dlCnt}× Dinas
                                  </span>
                                )}
                              </div>

                              {/* Aksi cepat 1 baris */}
                              {adaEditable && customCnt > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleSetRowWeek(p, "default")}
                                  className="mt-1.5 inline-flex items-center gap-1 text-[9.5px] font-bold text-slate-400 hover:text-[#00A5EC] cursor-pointer"
                                  title="Reset jadwal pekan ini kembali ke Default WFO"
                                >
                                  <RotateCcw className="w-2.5 h-2.5" /> Reset ke Default WFO
                                </button>
                              )}
                            </div>
                          </div>
                        </td>

                        {(p.jadwal || []).map((cell) => {
                          const cellKey = `${p.peserta_id}__${cell.tanggal}`;
                          const draft = drafts[cellKey];
                          const effTerjadwal = draft ? !draft.gunakan_default : cell.terjadwal;
                          const effMode = draft
                            ? (draft.gunakan_default ? "wfo" : draft.mode_kehadiran)
                            : cell.mode_kehadiran;
                          const effCatatan = draft ? draft.catatan : cell.catatan || "";
                          const isDirty = Boolean(draft);

                          if (!cell.hari_kerja || !cell.dalam_periode) {
                            const statusPeriode =
                              cell.status_periode ||
                              (p.tanggal_mulai && cell.tanggal < p.tanggal_mulai
                                ? "belum_mulai"
                                : p.tanggal_selesai && cell.tanggal > p.tanggal_selesai
                                ? "sudah_selesai"
                                : "luar_periode");

                            if (!cell.hari_kerja) {
                              const ketLibur = String(cell.alasan_kunci || "")
                                .replace(/^hari libur:\s*/i, "")
                                .trim();
                              return (
                                <td
                                  key={cell.tanggal}
                                  className={`px-2.5 py-3 text-center align-middle border-l ${
                                    isDark ? "border-white/5 bg-white/[0.01]" : "border-slate-100 bg-slate-50/40"
                                  }`}
                                >
                                  <div
                                    title={cell.alasan_kunci || "Hari Libur"}
                                    className={`inline-flex flex-col items-center gap-0.5 rounded-xl border px-2.5 py-1.5 ${
                                      isDark
                                        ? "border-rose-500/20 bg-rose-500/10 text-rose-300"
                                        : "border-rose-200/80 bg-rose-50/70 text-rose-600"
                                    }`}
                                  >
                                    <span className="inline-flex items-center gap-1 text-[9.5px] font-black">
                                      <CalendarOff className="w-3 h-3 shrink-0" />
                                      Libur
                                    </span>
                                    {ketLibur && (
                                      <span className="text-[8.5px] font-medium opacity-80 max-w-[120px] truncate">
                                        {ketLibur}
                                      </span>
                                    )}
                                  </div>
                                </td>
                              );
                            }

                            const isBelumMulai = statusPeriode === "belum_mulai";
                            const isSudahSelesai = statusPeriode === "sudah_selesai";

                            return (
                              <td
                                key={cell.tanggal}
                                className={`px-2.5 py-3 text-center align-middle border-l ${
                                  isDark ? "border-white/5 bg-white/[0.01]" : "border-slate-100 bg-slate-50/40"
                                }`}
                              >
                                <div
                                  title={cell.alasan_kunci}
                                  className={`inline-flex flex-col items-center gap-0.5 rounded-xl border px-2.5 py-1.5 ${
                                    isBelumMulai
                                      ? isDark
                                        ? "border-sky-500/25 bg-sky-500/10 text-sky-300"
                                        : "border-sky-200 bg-sky-50/80 text-sky-700"
                                      : isSudahSelesai
                                      ? isDark
                                        ? "border-white/10 bg-white/5 text-slate-300"
                                        : "border-slate-200 bg-slate-100/80 text-slate-600"
                                      : isDark
                                      ? "border-white/10 bg-white/5 text-slate-400"
                                      : "border-slate-200 bg-slate-50 text-slate-500"
                                  }`}
                                >
                                  <span className="inline-flex items-center gap-1 text-[9.5px] font-black">
                                    {isBelumMulai ? (
                                      <Clock className="w-3 h-3 shrink-0" />
                                    ) : isSudahSelesai ? (
                                      <CalendarCheck className="w-3 h-3 shrink-0" />
                                    ) : (
                                      <CalendarOff className="w-3 h-3 shrink-0" />
                                    )}
                                    {isBelumMulai
                                      ? "Belum Mulai"
                                      : isSudahSelesai
                                      ? "Magang Selesai"
                                      : "Luar Periode"}
                                  </span>
                                  <span className="text-[8.5px] font-semibold opacity-80">
                                    {isBelumMulai && p.tanggal_mulai
                                      ? `Mulai ${formatTglSingkat(p.tanggal_mulai)}`
                                      : isSudahSelesai && p.tanggal_selesai
                                      ? `Berakhir ${formatTglSingkat(p.tanggal_selesai)}`
                                      : "Di luar masa aktif"}
                                  </span>
                                </div>
                              </td>
                            );
                          }

                          if (!cell.bisa_diubah) {
                            const Meta = MODE_META[effMode] || MODE_META.wfo;
                            const Icon = Meta.icon;
                            return (
                              <td
                                key={cell.tanggal}
                                className={`px-2.5 py-3 text-center align-middle border-l ${
                                  isDark ? "border-white/5" : "border-slate-100"
                                }`}
                              >
                                <div
                                  title={cell.alasan_kunci}
                                  className={`inline-flex flex-col items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[10px] font-bold opacity-80 ${
                                    isDark ? "border-white/10 bg-white/5 text-slate-300" : "border-slate-200 bg-slate-50 text-slate-600"
                                  }`}
                                >
                                  <span className="inline-flex items-center gap-1">
                                    <Icon className="w-3 h-3" />
                                    {Meta.label}
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-[8.5px] text-slate-400">
                                    <Lock className="w-2.5 h-2.5" />
                                    {cell.presensi_status ? cell.presensi_status.toUpperCase() : "Terkunci"}
                                  </span>
                                </div>
                              </td>
                            );
                          }

                          return (
                            <td
                              key={cell.tanggal}
                              className={`px-2 py-2.5 align-top border-l transition-colors ${
                                isDark ? "border-white/5" : "border-slate-100"
                              } ${
                                isDirty
                                  ? isDark
                                    ? "bg-amber-500/10"
                                    : "bg-amber-50/70"
                                  : ""
                              }`}
                            >
                              <div className="flex flex-col gap-1.5">
                                {/* 3 pill tombol mode */}
                                <div className="grid grid-cols-3 gap-1">
                                  {["wfo", "wfh", "dinas_luar"].map((m) => {
                                    const Meta = MODE_META[m];
                                    const active = effMode === m && (m !== "wfo" || effTerjadwal);
                                    const isDefaultWfo = m === "wfo" && !effTerjadwal;
                                    return (
                                      <button
                                        key={m}
                                        type="button"
                                        onClick={() => {
                                          if (m === "wfo" && effTerjadwal && effMode === "wfo") {
                                            // Klik WFO lagi untuk kembali ke Default WFO (hapus custom schedule)
                                            updateCell(p.peserta_id, cell, { gunakan_default: true });
                                          } else {
                                            updateCell(p.peserta_id, cell, {
                                              gunakan_default: false,
                                              mode_kehadiran: m,
                                              catatan: effCatatan,
                                            });
                                          }
                                        }}
                                        title={
                                          m === "wfo" && effTerjadwal && effMode === "wfo"
                                            ? "Klik lagi untuk ubah ke Default WFO"
                                            : `Tetapkan ${Meta.label}`
                                        }
                                        className={`rounded-lg px-1 py-1.5 text-[9.5px] font-black transition-all cursor-pointer border ${
                                          active
                                            ? m === "wfo"
                                              ? "bg-emerald-600 border-emerald-600 text-white shadow-xs"
                                              : m === "wfh"
                                              ? "bg-[#00A5EC] border-[#00A5EC] text-white shadow-xs"
                                              : "bg-indigo-600 border-indigo-600 text-white shadow-xs"
                                            : isDefaultWfo
                                            ? isDark
                                              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                                              : "border-emerald-300 bg-emerald-50/70 text-emerald-700"
                                            : isDark
                                            ? "border-white/10 bg-white/5 text-slate-400 hover:text-slate-200"
                                            : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700"
                                        }`}
                                      >
                                        {Meta.short}
                                      </button>
                                    );
                                  })}
                                </div>

                                {/* Status label + toggle catatan */}
                                <div className="flex items-center justify-between gap-1 px-0.5">
                                  <span
                                    className={`text-[8.5px] font-bold truncate ${
                                      effTerjadwal
                                        ? "text-[#004F9F] dark:text-sky-300"
                                        : "text-slate-400"
                                    }`}
                                  >
                                    {effTerjadwal ? "Ditentukan Mentor" : "Default: WFO"}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setEditingNoteKey((prev) => (prev === cellKey ? null : cellKey))}
                                    title={effCatatan ? `Catatan: ${effCatatan}` : "Tambah catatan jadwal"}
                                    className={`inline-flex items-center gap-0.5 text-[8.5px] font-bold cursor-pointer ${
                                      effCatatan
                                        ? "text-[#00A5EC]"
                                        : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                    }`}
                                  >
                                    <MessageSquareText className="w-2.5 h-2.5" />
                                    <span>{effCatatan ? "Edit" : "Ket"}</span>
                                  </button>
                                </div>

                                {editingNoteKey === cellKey && (
                                  <input
                                    type="text"
                                    value={effCatatan}
                                    onChange={(e) =>
                                      updateCell(p.peserta_id, cell, {
                                        gunakan_default: false,
                                        mode_kehadiran: effMode,
                                        catatan: e.target.value,
                                      })
                                    }
                                    placeholder="Catatan tugas / lokasi..."
                                    className={`w-full rounded-lg border px-2 py-1 text-[10px] outline-none ${
                                      isDark
                                        ? "border-white/15 bg-[#0d1117] text-slate-100"
                                        : "border-slate-300 bg-white text-slate-700"
                                    }`}
                                  />
                                )}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Action bar simpan perubahan */}
          {draftCount > 0 && (
            <div
              className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 px-4 sm:px-6 py-3 border-t animate-[fadeslide_0.25s_ease-out] ${
                isDark ? "border-amber-500/20 bg-amber-500/10" : "border-amber-200 bg-amber-50/90"
              }`}
            >
              <p className={`text-xs font-bold ${isDark ? "text-amber-300" : "text-amber-800"}`}>
                Terdapat {draftCount} perubahan jadwal hari kerja yang belum disimpan.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setDrafts({});
                    setEditingNoteKey(null);
                  }}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer transition-colors ${
                    isDark
                      ? "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                      : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSimpan}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0B1442] to-[#004F9F] px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{saving ? "Menyimpan..." : "Simpan Jadwal"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default JadwalKerjaMentorCard;
