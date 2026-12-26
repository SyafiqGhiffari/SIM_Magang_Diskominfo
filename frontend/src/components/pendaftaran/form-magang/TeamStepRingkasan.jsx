import { useState } from "react";
import { Users, FileText, Eye, Edit3, AlertTriangle, CheckCircle2, ArrowLeft, Send, ShieldCheck } from "lucide-react";
import { getBidangKuotaMeta } from "../../../utils/bidangKuota";
import { getFileUrl } from "../../../utils/fileUrl";
import { formatTanggalIndonesia } from "../../../utils/formatTime";
import PreviewModal from "./PreviewModal";
import RefreshKuotaButton from "./RefreshKuotaButton";

const TeamStepRingkasan = ({
  dk,
  surface,
  txt,
  sub,
  draft,
  jumlahAnggota,
  bidangOptions,
  refreshBidang,
  bidangUpdatedAt,
  error,
  loading,
  onEditInfo,
  onEditMember,
  onBack,
  onSubmit,
}) => {
  const [previewData, setPreviewData] = useState(null);

  const isMahasiswa = draft?.kategori_pendaftar === "mahasiswa";
  const anggotaMap = new Map((draft?.anggota || []).map((a) => [a.urutan_anggota, a]));
  const slots = Array.from({ length: jumlahAnggota }, (_, idx) => {
    const urutan = idx + 1;
    return { urutan, member: anggotaMap.get(urutan) || null };
  });

  const missingSlots = slots.filter((s) => !s.member);
  const selectedBidang = bidangOptions.find((b) => b.nama === draft?.posisi_bidang);
  const kuotaMeta = selectedBidang ? getBidangKuotaMeta(selectedBidang, jumlahAnggota, dk) : null;
  const kuotaInvalid = Boolean(kuotaMeta?.isInsufficient);
  const canSubmit = Boolean(draft?.id) && missingSlots.length === 0 && !kuotaInvalid;

  const renderFileBtn = (path, label, isImage = false) => {
    if (!path) return null;
    return (
      <button
        type="button"
        onClick={() => setPreviewData({ path, label, isImage })}
        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10.5px] font-bold transition-colors cursor-pointer ${
          dk
            ? "bg-white/5 text-sky-400 hover:bg-white/10 border border-white/10"
            : "bg-sky-50 text-[#004F9F] hover:bg-sky-100 border border-sky-200/70"
        }`}
      >
        <Eye className="w-3 h-3" />
        <span>{label}</span>
      </button>
    );
  };

  return (
    <div className={`relative overflow-hidden rounded-2xl border p-6 md:p-8 shadow-xl ${surface}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <h3 className={`text-sm font-extrabold ${txt}`}>Ringkasan & Konfirmasi Pengajuan Tim</h3>
          <p className={`text-xs mt-1 ${sub}`}>
            Periksa seluruh data tim, penempatan bidang, serta dokumen kolektif maupun personel sebelum diajukan ke Diskominfo.
          </p>
        </div>
        {draft?.kode_tim && (
          <span className={`text-[10px] font-black tracking-wider px-3 py-1.5 rounded-full ${
            dk ? "bg-white/10 text-sky-400" : "bg-sky-50 text-[#004F9F]"
          }`}>
            KODE DRAF: {draft.kode_tim}
          </span>
        )}
      </div>

      {/* Ringkasan Kolektif */}
      <div className={`rounded-2xl border p-5 mb-6 ${dk ? "border-white/10 bg-white/[0.02]" : "border-slate-200/80 bg-slate-50/70"}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#004F9F] dark:text-[#00A5EC]" />
            <h4 className={`text-xs font-black uppercase tracking-wider ${txt}`}>Data Kolektif Tim</h4>
          </div>
          <button
            type="button"
            onClick={onEditInfo}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10.5px] font-bold cursor-pointer ${
              dk ? "bg-white/10 text-slate-200 hover:bg-white/15" : "bg-white text-[#004F9F] border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Edit3 className="w-3 h-3" />
            Ubah Info & Bidang
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <p className={`text-[10px] font-bold uppercase ${sub}`}>Kategori & Jumlah</p>
            <p className={`font-extrabold mt-0.5 ${txt}`}>
              {isMahasiswa ? "Mahasiswa" : "Siswa"} · {jumlahAnggota} Orang
            </p>
          </div>
          <div>
            <p className={`text-[10px] font-bold uppercase ${sub}`}>{isMahasiswa ? "Asal Kampus" : "Asal Sekolah"}</p>
            <p className={`font-extrabold mt-0.5 ${txt}`}>{draft?.asal_institusi || "-"}</p>
          </div>
          <div>
            <p className={`text-[10px] font-bold uppercase ${sub}`}>Bidang Penempatan</p>
            <p className={`font-extrabold mt-0.5 ${txt}`}>{draft?.posisi_bidang || "-"}</p>
            {kuotaMeta && (
              <p className={`text-[10px] mt-0.5 font-bold ${kuotaMeta.color}`}>{kuotaMeta.label}</p>
            )}
          </div>
          <div>
            <p className={`text-[10px] font-bold uppercase ${sub}`}>Periode Magang</p>
            <p className={`font-extrabold mt-0.5 ${txt}`}>
              {formatTanggalIndonesia(draft?.tanggal_mulai)} – {formatTanggalIndonesia(draft?.tanggal_selesai)}
            </p>
          </div>
        </div>

        <div className={`mt-4 pt-3.5 border-t flex flex-wrap items-center justify-between gap-2 ${dk ? "border-white/10" : "border-slate-200/80"}`}>
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-[11px] font-bold ${sub}`}>Berkas Kolektif:</span>
            {renderFileBtn(draft?.file_surat_pengantar, "Surat Pengantar")}
            {isMahasiswa && renderFileBtn(draft?.file_proposal_magang, "Proposal Magang")}
          </div>
          <RefreshKuotaButton
            dk={dk}
            refreshBidang={refreshBidang}
            lastUpdated={bidangUpdatedAt}
            label="Cek Kuota Terbaru"
          />
        </div>
      </div>

      {/* Warning jika kuota berkurang mendadak */}
      {kuotaInvalid && (
        <div className={`mb-5 rounded-2xl border p-4 flex items-start justify-between gap-3 ${
          dk ? "bg-red-500/10 border-red-400/25 text-red-300" : "bg-red-50 border-red-200 text-red-700"
        }`}>
          <div className="flex items-start gap-2.5 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold">Kuota Bidang Tidak Lagi Mencukupi</p>
              <p className="mt-0.5">
                Saat ini sisa kuota bidang <strong>{draft?.posisi_bidang}</strong> tinggal{" "}
                <strong>{kuotaMeta?.sisa ?? 0} kursi</strong>, tidak cukup untuk <strong>{jumlahAnggota} orang</strong>. Silakan pindah bidang terlebih dahulu.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onEditInfo}
            className="shrink-0 rounded-full bg-red-600 px-3.5 py-1.5 text-[11px] font-bold text-white cursor-pointer"
          >
            Pilih Bidang Lain
          </button>
        </div>
      )}

      {/* Daftar Personel */}
      <div className="space-y-3 mb-6">
        <div className="flex items-center justify-between">
          <h4 className={`text-xs font-black uppercase tracking-wider ${txt}`}>
            Daftar Personel Tim ({slots.length - missingSlots.length}/{slots.length} Lengkap)
          </h4>
        </div>

        {slots.map(({ urutan, member }) => {
          const isKetua = urutan === 1;
          return (
            <div
              key={urutan}
              className={`rounded-2xl border p-4 transition-all ${
                member
                  ? dk
                    ? "border-white/10 bg-white/[0.02]"
                    : "border-slate-200/80 bg-white"
                  : dk
                  ? "border-amber-500/30 bg-amber-500/5"
                  : "border-amber-300 bg-amber-50/50"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`h-9 w-9 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                    member
                      ? "bg-[#004F9F] text-white"
                      : "bg-amber-500/20 text-amber-600"
                  }`}>
                    {urutan}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className={`text-xs font-extrabold ${txt}`}>
                        {member ? member.nama_lengkap : `Personel ${urutan} Belum Diisi`}
                      </p>
                      <span className={`text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full ${
                        isKetua
                          ? dk ? "bg-sky-500/15 text-sky-400" : "bg-sky-100 text-[#004F9F]"
                          : dk ? "bg-white/10 text-slate-300" : "bg-slate-100 text-slate-600"
                      }`}>
                        {isKetua ? "Ketua Tim" : `Anggota ${urutan}`}
                      </span>
                      {member ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                      )}
                    </div>

                    {member && (
                      <div className={`mt-1 text-[11px] space-y-1 ${sub}`}>
                        <p>
                          Email: <strong className={txt}>{member.email}</strong> · HP: {member.nomor_hp} ·{" "}
                          {isMahasiswa
                            ? `NIM ${member.npm_nim || "-"} (${member.program_studi || "-"})`
                            : `NISN ${member.nisn || "-"} (${member.kelas || "-"} ${member.jurusan_sekolah || ""})`}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {renderFileBtn(member.file_pas_foto, "Pas Foto", true)}
                          {renderFileBtn(member.file_cv, "CV")}
                          {renderFileBtn(member.file_transkrip, isMahasiswa ? "Transkrip" : "Rapor")}
                          {renderFileBtn(member.file_portofolio, "Portofolio")}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onEditMember(urutan)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                    dk
                      ? "bg-white/10 text-slate-200 hover:bg-white/15"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  <FileText className="w-3 h-3" />
                  {member ? "Ubah" : "Lengkapi"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Catatan Aktivasi Akun */}
      <div className={`rounded-2xl border p-4 mb-5 flex items-start gap-3 text-xs ${
        dk ? "bg-[#00A5EC]/10 border-[#00A5EC]/20 text-[#7ec9ec]" : "bg-sky-50 border-sky-200 text-[#004F9F]"
      }`}>
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Pastikan email seluruh anggota aktif dan valid. Apabila pendaftaran tim disetujui admin, sistem akan langsung mengirimkan{" "}
          <strong>akun & kata sandi login acak</strong> ke email masing-masing anggota, disertai imbauan untuk segera mengganti kata sandi pada menu Kelola Akun.
        </p>
      </div>

      {error && (
        <div className={`mb-5 rounded-xl border p-4 text-xs font-semibold flex items-center gap-2 ${
          dk ? "bg-red-500/10 border-red-400/20 text-red-400" : "bg-red-50 border-red-200 text-red-600"
        }`}>
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className={`flex gap-4 pt-6 border-t ${dk ? "border-white/10" : "border-slate-100"}`}>
        <button
          type="button"
          onClick={onBack}
          disabled={loading}
          className={`flex-1 flex items-center justify-center gap-2 rounded-full border py-3 text-xs font-bold cursor-pointer transition-all ${
            dk ? "border-white/10 text-slate-300 hover:bg-white/5" : "border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali
        </button>
        <button
          type="button"
          onClick={onSubmit}
          disabled={!canSubmit || loading}
          className="flex-[2] flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0B1442] to-[#1E3A8A] py-3 text-xs font-bold text-white shadow-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer hover:brightness-110 transition-all"
        >
          {loading ? (
            <>
              <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Mengajukan Tim...
            </>
          ) : (
            <>
              <Send className="w-3.5 h-3.5" />
              Ajukan Pendaftaran Tim ({jumlahAnggota} Orang)
            </>
          )}
        </button>
      </div>

      {previewData && (
        <PreviewModal
          fileUrl={getFileUrl(previewData.path)}
          isImageUrl={previewData.isImage}
          label={previewData.label}
          onClose={() => setPreviewData(null)}
        />
      )}
    </div>
  );
};

export default TeamStepRingkasan;
