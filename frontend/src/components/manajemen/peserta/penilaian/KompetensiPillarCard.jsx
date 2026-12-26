import { useState } from "react";
import { Layers, ChevronDown, Calculator, ExternalLink, FileText } from "lucide-react";
import { getFileUrl } from "../../../../utils/fileUrl";

export const KompetensiPillarCard = ({
  title = "Pilar Kompetensi",
  icon: Icon = Layers,
  bobot = 20,
  rataRata = 0,
  predikat = "A",
  items = [],
  detailKalkulasi = null,
  isDark = false,
}) => {
  const [expandedIndex, setExpandedIndex] = useState(null);

  const toggleExpand = (idx) => {
    setExpandedIndex((prev) => (prev === idx ? null : idx));
  };

  const rataRataNum = Number(rataRata || 0).toFixed(2);
  const bobotNum = Math.round(Number(bobot || 0));

  const detailPresensi = detailKalkulasi?.presensi || {};
  const detailLogbook = detailKalkulasi?.logbook || {};
  const detailTugas = detailKalkulasi?.tugas || {};
  const detailLaporan = detailKalkulasi?.laporan || {};

  return (
    <div
      className={`rounded-2xl border p-3.5 sm:p-4 shadow-2xs transition-all space-y-3 ${
        isDark
          ? "border-white/10 bg-[#161b22] hover:border-white/20"
          : "border-slate-200/80 bg-white hover:border-slate-300"
      }`}
    >
      {/* 1. Header Pilar: Icon, Judul & Subtitle, Badge Predikat */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Kotak Icon Bulat */}
          <div
            className={`flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl border ${
              isDark
                ? "bg-sky-950/40 text-[#00A5EC] border-sky-800/30"
                : "bg-blue-50/80 text-[#004F9F] border-blue-100/80"
            }`}
          >
            <Icon className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
          </div>

          {/* Judul & Info Bobot/Rata-rata */}
          <div className="min-w-0">
            <h3
              className={`font-bold text-xs sm:text-sm truncate leading-snug ${
                isDark ? "text-slate-100" : "text-[#0B1442]"
              }`}
            >
              {title}
            </h3>
            <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
              Bobot: {bobotNum}% • Rata-rata: {rataRataNum}
            </p>
          </div>
        </div>

        {/* Badge Predikat di Kanan Atas */}
        <div
          className={`px-2.5 py-1 rounded-lg text-[10px] sm:text-[11px] font-bold shrink-0 shadow-2xs border ${
            isDark
              ? "bg-sky-950/60 text-[#00A5EC] border-sky-800/40"
              : "bg-blue-50 text-[#004F9F] border-blue-200/60"
          }`}
        >
          Predikat: {predikat}
        </div>
      </div>

      {/* 2. Daftar Sub-Item Indikator (Gaya Kotak Rounded dengan Skor di Kanan) */}
      <div className="space-y-2 pt-0.5">
        {items.map((it, idx) => {
          const itemJudul = it.judul || it.teks || `Indikator ${idx + 1}`;
          const rawScore = Number(it.nilai ?? 0);
          const itemScore = rawScore % 1 !== 0 ? rawScore.toFixed(2) : rawScore.toFixed(0);

          const itText = itemJudul.toLowerCase();
          const isPresensi = itText.includes("absensi") || itText.includes("presensi") || it.id?.includes("adm_1");
          const isLogbook = itText.includes("logbook") || it.id?.includes("adm_2");
          const isTugas = itText.includes("tugas") || it.id?.includes("adm_3");
          const isLaporan = itText.includes("laporan") || it.id?.includes("adm_4");
          const hasDetail = Boolean(detailKalkulasi && (isPresensi || isLogbook || isTugas || isLaporan));
          const isExpanded = expandedIndex === idx;

          return (
            <div
              key={idx}
              className={`py-2 px-3 sm:py-2.5 sm:px-3.5 rounded-xl transition-all ${
                isDark
                  ? "bg-slate-800/40 hover:bg-slate-800/60 border border-white/5"
                  : "bg-[#F8FAFC] hover:bg-slate-100/70 border border-slate-200/50"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                {/* Kolom Kiri: Judul Indikator & Tombol Accordion */}
                <div className="min-w-0 flex-1">
                  <h4
                    className={`text-[11.5px] sm:text-xs font-bold leading-snug ${
                      isDark ? "text-slate-200" : "text-slate-800"
                    }`}
                  >
                    {itemJudul}
                  </h4>

                  {/* Tombol Accordion Berada Tepat di Bawah Judul, Ukuran Lebih Ringkas & Rapi */}
                  {hasDetail && (
                    <button
                      type="button"
                      onClick={() => toggleExpand(idx)}
                      className="mt-1.5 inline-flex items-center gap-1.5 py-1 px-2.5 rounded-lg border border-slate-200/90 dark:border-white/10 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 text-[10px] sm:text-[10.5px] font-bold text-[#004F9F] dark:text-[#00A5EC] transition-all cursor-pointer shadow-2xs hover:scale-100.5 active:scale-99 w-fit"
                    >
                      <Calculator className="w-3 h-3" />
                      <span>
                        {isExpanded
                          ? (isPresensi
                              ? "Sembunyikan Rincian & Rumus Presensi"
                              : isLogbook
                              ? "Sembunyikan Rincian & Rumus Logbook"
                              : isTugas
                              ? "Sembunyikan Rincian Tugas"
                              : "Sembunyikan Berkas Naskah Laporan")
                          : (isPresensi
                              ? "Lihat Rincian & Rumus Presensi"
                              : isLogbook
                              ? "Lihat Rincian & Rumus Logbook"
                              : isTugas
                              ? `Lihat Rincian Tugas (${detailTugas.daftar?.length || 0})`
                              : "Lihat Berkas Naskah Laporan")}
                      </span>
                      <ChevronDown
                        className={`w-3 h-3 transition-transform duration-300 ease-in-out ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  )}
                </div>

                {/* Kolom Kanan: Angka Skor Besar */}
                <div
                  className={`text-xl sm:text-2xl font-black tabular-nums shrink-0 ${
                    isDark ? "text-sky-300" : "text-[#0B1442]"
                  }`}
                >
                  {itemScore}
                </div>
              </div>

              {/* Accordion Detail Transparansi Kalkulasi Administratif */}
              {hasDetail && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateRows: isExpanded ? "1fr" : "0fr",
                    transition:
                      "grid-template-rows 320ms cubic-bezier(0.4, 0, 0.2, 1)",
                  }}
                  className="grid overflow-hidden transition-[grid-template-rows] duration-320 ease-in-out"
                >
                  <div className="overflow-hidden min-h-0">
                    <div className="mt-2.5 pt-2 border-t border-dashed border-slate-200 dark:border-white/10 space-y-2 text-[10.5px]">
                      {/* Presensi Breakdown */}
                      {isPresensi && (
                        <>
                          <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-white/5 text-[10.5px] space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-700 dark:text-slate-300">
                                Rumus Perhitungan:
                              </span>
                              <span className="text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/40">
                                Terkunci Finalisasi Mentor
                              </span>
                            </div>
                            <code className="text-slate-600 dark:text-slate-300 font-mono text-[10px] block">
                              Skor = (Total Poin Presensi ÷ Total Hari Presensi) × 100%
                            </code>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 text-[10px]">
                            {/* Tepat Waktu */}
                            <div className="p-2 sm:p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/30 text-center">
                              <span className="text-emerald-800 dark:text-emerald-200 font-bold block text-[10.5px] leading-tight">
                                Tepat Waktu
                              </span>
                              <span className="text-emerald-600 dark:text-emerald-400 font-semibold text-[9.5px] block mt-0.5 leading-tight">
                                100 Poin
                              </span>
                              <span className="font-black text-emerald-950 dark:text-emerald-100 font-mono text-xs block mt-1.5">
                                {detailPresensi.hadir ?? 0} Hari
                              </span>
                            </div>

                            {/* Terlambat */}
                            <div className="p-2 sm:p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/30 text-center">
                              <span className="text-amber-800 dark:text-amber-200 font-bold block text-[10.5px] leading-tight">
                                Terlambat
                              </span>
                              <span className="text-amber-600 dark:text-amber-400 font-semibold text-[9.5px] block mt-0.5 leading-tight">
                                75 Poin
                              </span>
                              <span className="font-black text-amber-950 dark:text-amber-100 font-mono text-xs block mt-1.5">
                                {detailPresensi.terlambat ?? 0} Hari
                              </span>
                            </div>

                            {/* Izin / Sakit */}
                            <div className="p-2 sm:p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-800/30 text-center">
                              <span className="text-[#004F9F] dark:text-[#00A5EC] font-bold block text-[10.5px] leading-tight">
                                Izin / Sakit
                              </span>
                              <span className="text-blue-600 dark:text-sky-300 font-semibold text-[9.5px] block mt-0.5 leading-tight">
                                50 Poin
                              </span>
                              <span className="font-black text-blue-950 dark:text-blue-100 font-mono text-xs block mt-1.5">
                                {detailPresensi.izin_sakit ?? 0} Hari
                              </span>
                            </div>

                            {/* Alfa */}
                            <div className="p-2 sm:p-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-800/30 text-center">
                              <span className="text-rose-800 dark:text-rose-200 font-bold block text-[10.5px] leading-tight">
                                Alfa
                              </span>
                              <span className="text-rose-600 dark:text-rose-400 font-semibold text-[9.5px] block mt-0.5 leading-tight">
                                0 Poin
                              </span>
                              <span className="font-black text-rose-950 dark:text-rose-100 font-mono text-xs block mt-1.5">
                                {detailPresensi.alfa ?? 0} Hari
                              </span>
                            </div>
                          </div>

                          <div className="p-2 rounded-xl bg-slate-100/70 dark:bg-slate-800/90 text-[10.5px] font-mono flex items-center justify-between text-slate-700 dark:text-slate-300">
                            <span>Poin: {detailPresensi.total_poin ?? 0} ÷ {detailPresensi.total_hari ?? 0} hari</span>
                            <strong className="text-[#004F9F] dark:text-[#00A5EC]">= {Number(it.nilai ?? detailPresensi.skor ?? itemScore).toFixed(2)}%</strong>
                          </div>
                        </>
                      )}

                      {/* Logbook Breakdown */}
                      {isLogbook && (
                        <>
                          <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-white/5 text-[10.5px] space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-700 dark:text-slate-300">
                                Rumus Perhitungan:
                              </span>
                              <span className="text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/40">
                                Terkunci Finalisasi Mentor
                              </span>
                            </div>
                            <code className="text-slate-600 dark:text-slate-300 font-mono text-[10px] block">
                              Skor = (Hari Mengisi Logbook ÷ Total Hari Presensi) × 100%
                            </code>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                            <div className="p-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/30">
                              <span className="text-emerald-700 dark:text-emerald-300 font-bold block text-[10px]">Logbook Terisi Valid</span>
                              <span className="font-black text-emerald-900 dark:text-emerald-100 font-mono text-xs block mt-0.5">{detailLogbook.terisi ?? 0} Hari</span>
                            </div>
                            <div className="p-2 rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-slate-200 dark:border-white/10">
                              <span className="text-slate-600 dark:text-slate-400 font-bold block text-[10px]">Total Hari Presensi</span>
                              <span className="font-black text-slate-800 dark:text-slate-200 font-mono text-xs block mt-0.5">{detailLogbook.total_hari ?? 0} Hari</span>
                            </div>
                          </div>
                          <div className="p-2 rounded-xl bg-slate-100/70 dark:bg-slate-800/90 text-[10.5px] font-mono flex items-center justify-between text-slate-700 dark:text-slate-300">
                            <span>Rasio: ({detailLogbook.terisi ?? 0} ÷ {detailLogbook.total_hari ?? 0}) × 100%</span>
                            <strong className="text-[#004F9F] dark:text-[#00A5EC]">= {Number(it.nilai ?? detailLogbook.skor ?? itemScore).toFixed(2)}%</strong>
                          </div>
                        </>
                      )}

                      {/* Tugas Breakdown */}
                      {isTugas && (
                        <>
                          <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-white/5 text-[10.5px]">
                            <span className="font-bold text-slate-700 dark:text-slate-300 block mb-0.5">
                              Rumus Perhitungan:
                            </span>
                            <code className="text-slate-600 dark:text-slate-300 font-mono text-[10px] block">
                              Skor = Total Nilai Efektif ({detailTugas.total_nilai ?? 0}) ÷ Jumlah Tugas ({detailTugas.total_tugas ?? (detailTugas.daftar?.length || 0)})
                            </code>
                          </div>
                          {detailTugas.daftar && detailTugas.daftar.length > 0 ? (
                            <div className="rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden max-h-52 overflow-y-auto">
                              <table className="w-full text-left border-collapse text-[10px]">
                                <thead>
                                  <tr className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-white/10">
                                    <th className="py-1.5 px-2">No</th>
                                    <th className="py-1.5 px-2">Judul Tugas</th>
                                    <th className="py-1.5 px-2">Status</th>
                                    <th className="py-1.5 px-2 text-right">Nilai</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                                  {detailTugas.daftar.map((tItem, tIdx) => (
                                    <tr key={tItem.id || tIdx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                                      <td className="py-1.5 px-2 text-slate-400">{tIdx + 1}</td>
                                      <td className="py-1.5 px-2 font-medium text-slate-800 dark:text-slate-200">
                                        <div className="flex items-center gap-1.5">
                                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                                            tItem.tipe === "kuis"
                                              ? "bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300"
                                              : "bg-blue-100 text-[#004F9F] dark:bg-blue-950/50 dark:text-sky-300"
                                          }`}>
                                            {tItem.tipe === "kuis" ? "Kuis" : "Tugas"}
                                          </span>
                                          <span className="truncate max-w-[120px] sm:max-w-[200px]" title={tItem.judul}>
                                            {tItem.judul}
                                          </span>
                                        </div>
                                      </td>
                                      <td className="py-1.5 px-2">
                                        <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                                          tItem.status_pengumpulan === "dinilai"
                                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                                            : tItem.status_pengumpulan === "menunggu"
                                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                                            : tItem.status_pengumpulan === "revisi"
                                            ? "bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                        }`}>
                                          {tItem.status_pengumpulan === "dinilai" ? "Dinilai" : tItem.status_pengumpulan === "menunggu" ? "Menunggu" : tItem.status_pengumpulan === "revisi" ? "Revisi" : "Belum Kumpul"}
                                        </span>
                                      </td>
                                      <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                                        {tItem.nilai_efektif != null ? tItem.nilai_efektif : (tItem.nilai != null ? tItem.nilai : 0)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <div className="p-3 text-center text-slate-400 text-[10.5px] italic rounded-xl bg-slate-50 dark:bg-slate-800/40">
                              Tidak ada penugasan aktif (skor default 100%).
                            </div>
                          )}
                          <div className="p-2 rounded-xl bg-slate-100/70 dark:bg-slate-800/90 text-[10.5px] font-mono flex items-center justify-between text-slate-700 dark:text-slate-300">
                            <span>Rata-rata: {detailTugas.total_nilai ?? 0} ÷ {detailTugas.total_tugas ?? 0} tugas</span>
                            <strong className="text-[#004F9F] dark:text-[#00A5EC]">= {Number(it.nilai ?? detailTugas.skor ?? itemScore).toFixed(2)}%</strong>
                          </div>
                        </>
                      )}

                      {/* Laporan Breakdown */}
                      {isLaporan && (
                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-white/5 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-600 dark:text-slate-400 font-medium text-[10.5px]">Status Verifikasi:</span>
                            <span className={`px-2 py-0.5 rounded-md font-bold text-[9.5px] ${
                              detailLaporan.disetujui
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200"
                                : "bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200"
                            }`}>
                              {detailLaporan.disetujui ? "Disetujui Mentor (100%)" : "Belum Disetujui (0%)"}
                            </span>
                          </div>
                          {detailLaporan.file_laporan ? (
                            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-dashed border-slate-200 dark:border-white/10">
                              <span className="text-slate-500 dark:text-slate-400 text-[10px] truncate max-w-[200px]" title={detailLaporan.file_laporan}>
                                <FileText className="w-3 h-3 inline mr-1 text-emerald-600 dark:text-emerald-400" />
                                {detailLaporan.file_laporan.split("/").pop()}
                              </span>
                              <a
                                href={getFileUrl(detailLaporan.file_laporan)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#004F9F] text-white hover:bg-[#003B77] transition-colors shadow-xs shrink-0"
                              >
                                <ExternalLink className="w-2.5 h-2.5" />
                                <span>Buka PDF</span>
                              </a>
                            </div>
                          ) : (
                            <p className="text-[10px] text-slate-400 italic">Peserta belum mengunggah berkas naskah laporan.</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default KompetensiPillarCard;
