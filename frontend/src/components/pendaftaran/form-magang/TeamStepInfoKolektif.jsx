import { useState } from "react";
import { Building2, Calendar, Users, AlertTriangle, ArrowLeft, ArrowRight, Info } from "lucide-react";
import { saveDraftInfoKelompok } from "../../../services/pendaftaranService";
import { toastError, toastSuccess } from "../../../utils/swal";
import { getBidangKuotaMeta } from "../../../utils/bidangKuota";
import { getFileUrl } from "../../../utils/fileUrl";
import { formatTanggalIndonesia } from "../../../utils/formatTime";
import {
  MIN_DURASI_MAGANG_HARI,
  MIN_JEDA_MULAI_MAGANG_HARI,
  addDaysStr,
  getTodayLocalStr,
  validatePeriodeMagang,
} from "../../../utils/dateValidation";
import DraftDocUploadCard from "./DraftDocUploadCard";
import PreviewModal from "./PreviewModal";
import RefreshKuotaButton from "./RefreshKuotaButton";

const TeamStepInfoKolektif = ({
  dk,
  surface,
  txt,
  sub,
  inputCls,
  kategori,
  jumlahAnggota,
  bidangOptions,
  bidangLoading,
  refreshBidang,
  bidangUpdatedAt,
  user,
  draft,
  onSavedDraft,
  onBack,
  onNext,
}) => {
  const isMahasiswa = kategori === "mahasiswa";

  const [asalInstitusi, setAsalInstitusi] = useState(
    () => draft?.asal_institusi || user?.institusi || ""
  );
  const [posisiBidang, setPosisiBidang] = useState(() => draft?.posisi_bidang || "");
  const [tanggalMulai, setTanggalMulai] = useState(
    () => (draft?.tanggal_mulai ? String(draft.tanggal_mulai).split("T")[0] : "")
  );
  const [tanggalSelesai, setTanggalSelesai] = useState(
    () => (draft?.tanggal_selesai ? String(draft.tanggal_selesai).split("T")[0] : "")
  );

  const [suratFile, setSuratFile] = useState(null);
  const [proposalFile, setProposalFile] = useState(null);
  const [hapusProposal, setHapusProposal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewData, setPreviewData] = useState(null);

  const existingSuratPath = draft?.file_surat_pengantar || "";
  const existingProposalPath = draft?.file_proposal_magang || "";

  const todayStr = getTodayLocalStr();
  const minTanggalMulai = addDaysStr(todayStr, MIN_JEDA_MULAI_MAGANG_HARI);
  const minTanggalSelesai = tanggalMulai
    ? addDaysStr(tanggalMulai, MIN_DURASI_MAGANG_HARI - 1)
    : addDaysStr(minTanggalMulai, MIN_DURASI_MAGANG_HARI - 1);

  const periodeCheck = validatePeriodeMagang(tanggalMulai, tanggalSelesai, {
    minStartDays: MIN_JEDA_MULAI_MAGANG_HARI,
  });

  const selectedBidang = bidangOptions.find((b) => b.nama === posisiBidang);
  const selectedKuota = selectedBidang ? getBidangKuotaMeta(selectedBidang, jumlahAnggota, dk) : null;
  const isSelectedInsufficient = Boolean(selectedKuota?.isInsufficient);

  const hasSurat = Boolean(suratFile || existingSuratPath);
  const hasProposal = !isMahasiswa || Boolean(proposalFile || (existingProposalPath && !hapusProposal));

  const isFormValid =
    Boolean(asalInstitusi.trim()) &&
    Boolean(posisiBidang) &&
    !isSelectedInsufficient &&
    periodeCheck.valid &&
    hasSurat &&
    hasProposal;

  const focusInputCls = `${inputCls} !mt-0 transition-all duration-200 focus:shadow-[0_0_0_4px_rgba(0,165,236,0.12)]`;

  const handleSaveAndNext = async () => {
    if (!asalInstitusi.trim()) {
      toastError(isMahasiswa ? "Nama asal kampus wajib diisi." : "Nama asal sekolah wajib diisi.");
      return;
    }
    if (!periodeCheck.valid) {
      toastError(periodeCheck.message || "Periode magang belum lengkap atau kurang dari 30 hari.");
      return;
    }
    if (!posisiBidang) {
      toastError("Pilih bidang penempatan untuk tim terlebih dahulu.");
      return;
    }
    if (isSelectedInsufficient) {
      toastError(`Sisa kuota bidang "${posisiBidang}" tidak mencukupi untuk tim berjumlah ${jumlahAnggota} orang.`);
      return;
    }
    if (!hasSurat) {
      toastError("Surat Pengantar kolektif (PDF) wajib diunggah.");
      return;
    }
    if (!hasProposal) {
      toastError("Proposal Magang kolektif (PDF) wajib diunggah untuk kategori Mahasiswa.");
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("kategori_pendaftar", kategori);
      fd.append("jumlah_anggota", String(jumlahAnggota));
      fd.append("asal_institusi", asalInstitusi.trim());
      fd.append("posisi_bidang", posisiBidang);
      fd.append("tanggal_mulai", tanggalMulai);
      fd.append("tanggal_selesai", tanggalSelesai);

      if (suratFile) fd.append("file_surat_pengantar", suratFile);
      if (isMahasiswa && proposalFile) {
        fd.append("file_proposal_magang", proposalFile);
      } else if (!isMahasiswa && existingProposalPath) {
        fd.append("hapus_file_proposal_magang", "true");
      }

      const res = await saveDraftInfoKelompok(fd);
      if (res?.data) {
        onSavedDraft(res.data);
      }
      if (refreshBidang) refreshBidang(true);
      toastSuccess("Informasi & berkas kolektif tim tersimpan");
      onNext(res?.data);
    } catch (err) {
      if (refreshBidang) refreshBidang(true);
      toastError(err.response?.data?.message || "Gagal menyimpan informasi tim.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`relative overflow-hidden rounded-2xl border p-6 md:p-8 shadow-xl ${surface}`}>
      <div className="relative flex flex-wrap items-start justify-between gap-3 mb-2">
        <div>
          <h3 className={`text-sm font-extrabold ${txt}`}>Informasi Tim, Bidang & Berkas Kolektif</h3>
          <p className={`text-xs mt-1 ${sub}`}>
            Data dan berkas di langkah ini berlaku bersama untuk seluruh <strong>{jumlahAnggota} orang</strong> personel tim.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wide px-3 py-1.5 rounded-full ${
            dk ? "bg-[#00A5EC]/15 text-[#00A5EC]" : "bg-[#004F9F]/10 text-[#004F9F]"
          }`}>
            <Users className="w-3.5 h-3.5" />
            Tim {jumlahAnggota} Orang · {isMahasiswa ? "Mahasiswa" : "Siswa"}
          </span>
        </div>
      </div>

      {/* Periode & Institusi */}
      <div className={`mt-6 rounded-2xl border p-5 md:p-6 space-y-5 ${dk ? "border-white/10 bg-white/[0.02]" : "border-slate-100 bg-slate-50/50"}`}>
        <div>
          <label className={`flex items-center gap-2 text-xs font-bold mb-1.5 ${txt}`}>
            <Building2 className="w-3.5 h-3.5 text-[#004F9F] dark:text-[#00A5EC]" />
            <span>{isMahasiswa ? "Asal Kampus / Perguruan Tinggi" : "Asal Sekolah (SMA/SMK/MA)"}</span>
            <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={asalInstitusi}
            onChange={(e) => setAsalInstitusi(e.target.value)}
            placeholder={isMahasiswa ? "Contoh: Universitas Gadjah Mada" : "Contoh: SMK Negeri 1 Ponorogo"}
            className={focusInputCls}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={`flex items-center gap-2 text-xs font-bold mb-1.5 ${txt}`}>
              <Calendar className="w-3.5 h-3.5 text-[#004F9F] dark:text-[#00A5EC]" />
              <span>Tanggal Mulai Magang Tim</span>
              <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              min={minTanggalMulai}
              value={tanggalMulai}
              onChange={(e) => setTanggalMulai(e.target.value)}
              className={focusInputCls}
              required
            />
          </div>
          <div>
            <label className={`flex items-center gap-2 text-xs font-bold mb-1.5 ${txt}`}>
              <Calendar className="w-3.5 h-3.5 text-[#004F9F] dark:text-[#00A5EC]" />
              <span>Tanggal Selesai Magang Tim</span>
              <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              min={minTanggalSelesai}
              value={tanggalSelesai}
              onChange={(e) => setTanggalSelesai(e.target.value)}
              className={focusInputCls}
              required
            />
          </div>
        </div>

        {periodeCheck.message ? (
          <div className={`flex items-center gap-2 rounded-xl px-3 py-2 text-[11px] font-semibold ${dk ? "bg-red-500/10 text-red-400" : "bg-red-50 text-red-600 border border-red-200"}`}>
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{periodeCheck.message}</span>
          </div>
        ) : periodeCheck.valid && periodeCheck.durasiHari ? (
          <div className={`flex items-center gap-2 rounded-xl px-3 py-2 text-[11px] ${dk ? "bg-[#00A5EC]/10 text-[#7ec9ec]" : "bg-sky-50 text-[#004F9F]"}`}>
            <Info className="w-4 h-4 shrink-0" />
            <span>Durasi magang tim: <strong>{periodeCheck.durasiHari} hari kalender</strong> (minimal 30 hari terpenuhi)</span>
          </div>
        ) : (
          <div className={`flex items-center gap-2 rounded-xl px-3 py-2 text-[11px] ${dk ? "bg-white/5 text-slate-400" : "bg-slate-100 text-slate-600"}`}>
            <Info className="w-4 h-4 shrink-0" />
            <span>
              Mulai paling cepat <strong>{formatTanggalIndonesia(minTanggalMulai, true)}</strong> (H+{MIN_JEDA_MULAI_MAGANG_HARI}) dengan durasi minimal <strong>{MIN_DURASI_MAGANG_HARI} hari</strong>.
            </span>
          </div>
        )}
      </div>

      {/* Pilihan Bidang dengan Validasi Sisa Kuota >= jumlahAnggota */}
      <div className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h4 className={`text-xs font-black uppercase tracking-wider ${txt}`}>Bidang Penempatan Tim</h4>
            <p className={`text-[11px] mt-0.5 ${sub}`}>
              Bidang dengan sisa kuota kurang dari <strong>{jumlahAnggota} kursi</strong> otomatis dikunci.
            </p>
          </div>
          <RefreshKuotaButton
            dk={dk}
            refreshBidang={refreshBidang}
            lastUpdated={bidangUpdatedAt}
            label="Muat Ulang Kuota"
          />
        </div>

        {bidangLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {[...Array(4)].map((_, i) => (
              <div key={i} className={`h-24 rounded-2xl animate-pulse ${dk ? "bg-white/5" : "bg-slate-100"}`} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {bidangOptions.map((opt) => {
              const active = posisiBidang === opt.nama;
              const kuotaMeta = getBidangKuotaMeta(opt, jumlahAnggota, dk);
              const locked = kuotaMeta.isInsufficient;

              return (
                <button
                  key={opt.id ?? opt.nama}
                  type="button"
                  onClick={() => {
                    if (locked) {
                      toastError(`Bidang "${opt.nama}" tidak cukup untuk tim ${jumlahAnggota} orang (${kuotaMeta.label}).`);
                      return;
                    }
                    setPosisiBidang(opt.nama);
                  }}
                  className={`text-left p-4 rounded-2xl border-2 transition-all relative ${
                    locked
                      ? dk
                        ? "border-red-900/35 bg-red-950/15 opacity-70 cursor-not-allowed"
                        : "border-red-200 bg-red-50/40 opacity-75 cursor-not-allowed"
                      : active
                      ? "border-[#004F9F] bg-[#00A5EC]/[0.07] shadow-lg shadow-[#004F9F]/10 cursor-pointer"
                      : dk
                      ? "border-white/10 bg-white/[0.02] hover:border-white/25 cursor-pointer"
                      : "border-slate-200 bg-white hover:border-slate-300 cursor-pointer"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-sm font-extrabold ${
                      locked ? "text-red-500" : active ? (dk ? "text-[#00A5EC]" : "text-[#004F9F]") : txt
                    }`}>
                      {opt.nama}
                    </span>
                    {locked ? (
                      <span className="shrink-0 rounded-full bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-400 border border-red-300 dark:border-red-800 px-2 py-0.5 text-[9px] font-black uppercase">
                        {kuotaMeta.isFull ? "Penuh" : `Sisa ${kuotaMeta.sisa}`}
                      </span>
                    ) : active ? (
                      <span className="shrink-0 rounded-full bg-[#004F9F] text-white px-2 py-0.5 text-[9px] font-black uppercase">
                        Dipilih
                      </span>
                    ) : null}
                  </div>
                  {opt.deskripsi && (
                    <p className={`text-[11px] mt-1 line-clamp-2 ${sub}`}>{opt.deskripsi}</p>
                  )}
                  <p className={`text-[10px] mt-2 flex items-center gap-1.5 font-bold ${kuotaMeta.color}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${kuotaMeta.dot}`} />
                    <span>{kuotaMeta.label}</span>
                    {kuotaMeta.antrean > 0 && (
                      <span className={`font-medium ${sub}`}>
                        ({kuotaMeta.aktif} aktif, {kuotaMeta.antrean} antrean)
                      </span>
                    )}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Dokumen Kolektif */}
      <div className="mt-6">
        <h4 className={`text-xs font-black uppercase tracking-wider mb-1 ${txt}`}>Berkas Kolektif Tim</h4>
        <p className={`text-[11px] mb-3.5 ${sub}`}>
          Cukup diunggah sekali mewakili seluruh tim. Pastikan nama seluruh personel tim tercantum di dalam surat/proposal.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <DraftDocUploadCard
            dk={dk}
            txt={txt}
            sub={sub}
            docKey="file_surat_pengantar"
            title={isMahasiswa ? "Surat Pengantar Kampus (Tim)" : "Surat Pengantar Sekolah (Tim)"}
            desc="Surat izin resmi dari institusi yang mencantumkan nama seluruh anggota tim dan periode magang."
            note="Pastikan surat pengantar mencantumkan periode yang sama dengan form ini."
            wajib
            file={suratFile}
            existingPath={existingSuratPath}
            onSelectFile={setSuratFile}
            onClearFile={() => setSuratFile(null)}
            onPreview={setPreviewData}
          />

          {isMahasiswa && (
            <DraftDocUploadCard
              dk={dk}
              txt={txt}
              sub={sub}
              docKey="file_proposal_magang"
              title="Proposal Magang (Tim)"
              desc="Proposal rencana kegiatan magang bersama yang disetujui kampus."
              note="Wajib untuk kategori mahasiswa."
              wajib
              file={proposalFile}
              existingPath={existingProposalPath}
              removed={hapusProposal}
              onSelectFile={(f) => {
                setProposalFile(f);
                setHapusProposal(false);
              }}
              onClearFile={() => {
                setProposalFile(null);
                setHapusProposal(true);
              }}
              onPreview={setPreviewData}
            />
          )}
        </div>
      </div>

      <div className={`flex gap-4 pt-6 mt-6 border-t ${dk ? "border-white/10" : "border-slate-100"}`}>
        <button
          type="button"
          onClick={onBack}
          disabled={saving}
          className={`flex-1 flex items-center justify-center gap-2 rounded-full border py-3 text-xs font-bold cursor-pointer transition-all ${
            dk ? "border-white/10 text-slate-300 hover:bg-white/5" : "border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali
        </button>
        <button
          type="button"
          onClick={handleSaveAndNext}
          disabled={!isFormValid || saving}
          className="flex-[2] flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0B1442] to-[#1E3A8A] py-3 text-xs font-bold text-white shadow-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer hover:brightness-110 transition-all"
        >
          {saving ? (
            <>
              <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Menyimpan Draf Tim...
            </>
          ) : (
            <>
              Simpan Draf & Lanjut ke Data Ketua
              <ArrowRight className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>

      {previewData && (
        <PreviewModal
          file={previewData.file}
          fileUrl={previewData.existingPath ? getFileUrl(previewData.existingPath) : undefined}
          isImageUrl={previewData.isImage}
          label={previewData.title}
          onClose={() => setPreviewData(null)}
          onGantiFile={() => {
            const key = previewData.docKey;
            setPreviewData(null);
            document.querySelector(`input[data-doc="${key}"]`)?.click();
          }}
        />
      )}
    </div>
  );
};

export default TeamStepInfoKolektif;
