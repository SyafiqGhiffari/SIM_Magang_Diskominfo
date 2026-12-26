import { useState } from "react";
import { UserCheck, Copy, CheckCircle2, AlertCircle, ArrowLeft, ArrowRight, Mail } from "lucide-react";
import { saveDraftAnggotaKelompok } from "../../../services/pendaftaranService";
import { toastError, toastSuccess } from "../../../utils/swal";
import { getFileUrl } from "../../../utils/fileUrl";
import { getMaxBirthDateStr, validateTanggalLahir } from "../../../utils/dateValidation";
import DraftDocUploadCard from "./DraftDocUploadCard";
import PreviewModal from "./PreviewModal";

const PERSONAL_DOC_CONFIGS = (isMahasiswa) => [
  {
    key: "pas_foto",
    field: "file_pas_foto",
    title: "Pas Foto Terbaru",
    desc: "Foto formal terbaru latar merah (format JPG/JPEG/PNG).",
    note: "Digunakan untuk kartu identitas peserta & administrasi.",
    wajib: true,
    isImage: true,
  },
  {
    key: "cv",
    field: "file_cv",
    title: "Curriculum Vitae (CV)",
    desc: "Riwayat hidup dan pengalaman terbaru personel ini (PDF).",
    wajib: false,
    isImage: false,
  },
  {
    key: "transkrip",
    field: "file_transkrip",
    title: isMahasiswa ? "Transkrip Nilai" : "Rapor Terakhir",
    desc: isMahasiswa ? "Transkrip akademik terakhir personel ini (PDF)." : "Rapor semester terakhir personel ini (PDF).",
    wajib: false,
    isImage: false,
  },
  {
    key: "portofolio",
    field: "file_portofolio",
    title: "Portofolio",
    desc: "Karya/proyek relevan yang pernah dibuat (PDF).",
    wajib: false,
    isImage: false,
  },
];

const buildInitialPersonForm = ({ savedMember, urutan, draft, user, isMahasiswa }) => {
  const isKetua = urutan === 1;
  return {
    nama_lengkap: savedMember?.nama_lengkap || (isKetua ? user?.nama || "" : ""),
    email: savedMember?.email || (isKetua ? user?.email || "" : ""),
    nomor_hp: savedMember?.nomor_hp || (isKetua ? user?.no_hp || "" : ""),
    alamat_lengkap: savedMember?.alamat_lengkap || "",
    tempat_lahir: savedMember?.tempat_lahir || "",
    tanggal_lahir: savedMember?.tanggal_lahir ? String(savedMember.tanggal_lahir).split("T")[0] : "",
    jenis_kelamin: savedMember?.jenis_kelamin || "Laki-laki",
    npm_nim: savedMember?.npm_nim || "",
    asal_kampus: savedMember?.asal_kampus || (isMahasiswa ? draft?.asal_institusi || user?.institusi || "" : ""),
    fakultas: savedMember?.fakultas || "",
    program_studi: savedMember?.program_studi || "",
    semester: savedMember?.semester || "",
    nisn: savedMember?.nisn || "",
    asal_sekolah: savedMember?.asal_sekolah || (!isMahasiswa ? draft?.asal_institusi || user?.institusi || "" : ""),
    kelas: savedMember?.kelas || "",
    jurusan_sekolah: savedMember?.jurusan_sekolah || "",
  };
};

const PersonelFormInner = ({
  dk,
  txt,
  sub,
  inputCls,
  urutan,
  jumlahAnggota,
  isKetuaStep,
  kategori,
  draft,
  savedMember,
  ketuaMember,
  user,
  onSavedDraft,
  onAdvanceAfterSave,
  onBack,
}) => {
  const isMahasiswa = kategori === "mahasiswa";
  const isKetua = urutan === 1;

  const [form, setForm] = useState(() =>
    buildInitialPersonForm({ savedMember, urutan, draft, user, isMahasiswa })
  );
  const [files, setFiles] = useState({ pas_foto: null, cv: null, transkrip: null, portofolio: null });
  const [removed, setRemoved] = useState({ cv: false, transkrip: false, portofolio: false });
  const [saving, setSaving] = useState(false);
  const [previewData, setPreviewData] = useState(null);

  const maxBirthDate = getMaxBirthDateStr();
  const tglLahirCheck = form.tanggal_lahir
    ? validateTanggalLahir(form.tanggal_lahir)
    : { valid: true, message: "" };

  const focusInputCls = `${inputCls} !mt-0 transition-all duration-200 focus:shadow-[0_0_0_4px_rgba(0,165,236,0.12)]`;

  const otherMembers = (draft?.anggota || []).filter((a) => a.urutan_anggota !== urutan);
  const trimmedEmail = form.email.trim().toLowerCase();
  const isDuplicateTeamEmail = Boolean(
    trimmedEmail && otherMembers.some((m) => (m.email || "").trim().toLowerCase() === trimmedEmail)
  );
  const isSameAsKetuaUserEmail =
    !isKetua && Boolean(trimmedEmail) && trimmedEmail === (user?.email || "").trim().toLowerCase();

  const trimmedIdentitas = (isMahasiswa ? form.npm_nim : form.nisn).trim().toLowerCase();
  const isDuplicateTeamIdentitas = Boolean(
    trimmedIdentitas &&
      otherMembers.some((m) => ((isMahasiswa ? m.npm_nim : m.nisn) || "").trim().toLowerCase() === trimmedIdentitas)
  );

  const hasPasFoto = Boolean(files.pas_foto || savedMember?.file_pas_foto);

  const handleCopyEducationFromKetua = () => {
    if (isMahasiswa) {
      setForm((p) => ({
        ...p,
        asal_kampus: ketuaMember?.asal_kampus || draft?.asal_institusi || p.asal_kampus,
        fakultas: ketuaMember?.fakultas || p.fakultas,
        program_studi: ketuaMember?.program_studi || p.program_studi,
      }));
    } else {
      setForm((p) => ({
        ...p,
        asal_sekolah: ketuaMember?.asal_sekolah || draft?.asal_institusi || p.asal_sekolah,
        kelas: ketuaMember?.kelas || p.kelas,
        jurusan_sekolah: ketuaMember?.jurusan_sekolah || p.jurusan_sekolah,
      }));
    }
    toastSuccess("Data institusi & jurusan dari Ketua Tim disalin");
  };

  const handleSaveMember = async () => {
    if (
      !form.nama_lengkap.trim() ||
      !form.tempat_lahir.trim() ||
      !form.tanggal_lahir ||
      !form.jenis_kelamin ||
      !trimmedEmail ||
      !form.nomor_hp.trim() ||
      !form.alamat_lengkap.trim()
    ) {
      toastError(`Lengkapi seluruh data diri ${isKetua ? "Ketua Tim" : `Anggota ${urutan}`}.`);
      return;
    }
    if (!tglLahirCheck.valid) {
      toastError(tglLahirCheck.message);
      return;
    }
    if (isDuplicateTeamEmail) {
      toastError(`Email '${trimmedEmail}' sudah dipakai personel lain di tim ini.`);
      return;
    }
    if (isSameAsKetuaUserEmail) {
      toastError("Email anggota harus berbeda dari email akun Ketua Tim agar masing-masing mendapat akun terpisah.");
      return;
    }

    if (isMahasiswa) {
      if (!form.npm_nim.trim() || !form.asal_kampus.trim() || !form.fakultas.trim() || !form.program_studi.trim()) {
        toastError("Lengkapi seluruh data pendidikan mahasiswa.");
        return;
      }
      if (form.semester) {
        const sem = Number(form.semester);
        if (!Number.isInteger(sem) || sem < 1 || sem > 14) {
          toastError("Semester harus berupa angka antara 1 sampai 14.");
          return;
        }
      }
      if (isDuplicateTeamIdentitas) {
        toastError(`NPM/NIM '${form.npm_nim}' sudah digunakan oleh personel lain di tim ini.`);
        return;
      }
    } else {
      if (!form.nisn.trim() || !form.asal_sekolah.trim() || !form.kelas.trim() || !form.jurusan_sekolah.trim()) {
        toastError("Lengkapi seluruh data pendidikan siswa.");
        return;
      }
      if (isDuplicateTeamIdentitas) {
        toastError(`NISN '${form.nisn}' sudah digunakan oleh personel lain di tim ini.`);
        return;
      }
    }

    if (!hasPasFoto) {
      toastError(`Pas Foto wajib diunggah untuk ${isKetua ? "Ketua Tim" : `Anggota ${urutan}`}.`);
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v ?? "").trim()));
      ["pas_foto", "cv", "transkrip", "portofolio"].forEach((k) => {
        if (files[k]) {
          fd.append(`file_${k}`, files[k]);
        } else if (removed[k]) {
          fd.append(`hapus_file_${k}`, "true");
        }
      });

      const res = await saveDraftAnggotaKelompok(urutan, fd);
      if (res?.data) {
        onSavedDraft(res.data);
      }
      toastSuccess(`${isKetua ? "Data Ketua Tim" : `Data Anggota ${urutan}`} berhasil disimpan`);
      onAdvanceAfterSave(urutan, res?.data);
    } catch (err) {
      toastError(err.response?.data?.message || "Gagal menyimpan data personel tim.");
    } finally {
      setSaving(false);
    }
  };

  const docConfigs = PERSONAL_DOC_CONFIGS(isMahasiswa);
  const submitLabel = isKetuaStep
    ? "Simpan Data Ketua & Lanjut ke Anggota 2"
    : urutan < jumlahAnggota
    ? `Simpan Anggota ${urutan} & Lanjut ke Anggota ${urutan + 1}`
    : `Simpan Anggota ${urutan} & Lihat Ringkasan Tim`;

  return (
    <div className="space-y-6">
      {/* Data Diri */}
      <div className={`rounded-2xl border p-5 md:p-6 ${dk ? "border-white/10 bg-white/[0.02]" : "border-slate-100 bg-slate-50/50"}`}>
        <h4 className={`text-[11px] font-black uppercase tracking-wider mb-4 ${sub}`}>
          Identitas & Kontak ({isKetua ? "Ketua Tim" : `Anggota ${urutan}`})
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
              Nama Lengkap <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.nama_lengkap}
              onChange={(e) => setForm((p) => ({ ...p, nama_lengkap: e.target.value }))}
              placeholder="Nama lengkap sesuai KTP/KTM/Kartu Pelajar"
              className={focusInputCls}
            />
          </div>

          <div>
            <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
              Tempat Lahir <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.tempat_lahir}
              onChange={(e) => setForm((p) => ({ ...p, tempat_lahir: e.target.value }))}
              placeholder="Contoh: Ponorogo"
              className={focusInputCls}
            />
          </div>

          <div>
            <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
              Tanggal Lahir <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              max={maxBirthDate}
              value={form.tanggal_lahir}
              onChange={(e) => setForm((p) => ({ ...p, tanggal_lahir: e.target.value }))}
              className={focusInputCls}
            />
            {form.tanggal_lahir && !tglLahirCheck.valid && (
              <p className="mt-1 text-[10.5px] font-bold text-red-500">{tglLahirCheck.message}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
              Jenis Kelamin <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-3">
              {["Laki-laki", "Perempuan"].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, jenis_kelamin: g }))}
                  className={`flex-1 rounded-xl border-2 py-2 text-xs font-bold cursor-pointer transition-all ${
                    form.jenis_kelamin === g
                      ? "border-[#004F9F] bg-[#00A5EC]/10 text-[#004F9F]"
                      : dk
                      ? "border-white/10 text-slate-400"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
              Email Aktif {isKetua ? "(Ketua Tim)" : "(Untuk Akun Peserta)"} <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="nama@email.com"
              className={focusInputCls}
            />
            {isDuplicateTeamEmail || isSameAsKetuaUserEmail ? (
              <p className="mt-1 text-[10.5px] font-bold text-red-500">
                {isSameAsKetuaUserEmail
                  ? "Email anggota tidak boleh sama dengan email akun Ketua Tim."
                  : "Email ini sudah dipakai personel lain di tim."}
              </p>
            ) : (
              <p className={`mt-1 flex items-center gap-1 text-[10px] ${sub}`}>
                <Mail className="w-3 h-3 shrink-0" />
                {isKetua
                  ? "Email Ketua Tim menerima ringkasan kelulusan tim."
                  : "Akun & kata sandi login akan dikirim langsung ke email ini bila diterima."}
              </p>
            )}
          </div>

          <div>
            <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
              Nomor HP / WhatsApp <span className="text-red-500">*</span>
            </label>
            <input
              type="tel"
              inputMode="numeric"
              value={form.nomor_hp}
              onChange={(e) => setForm((p) => ({ ...p, nomor_hp: e.target.value.replace(/\D/g, "") }))}
              placeholder="081234567890"
              className={focusInputCls}
            />
          </div>

          <div className="sm:col-span-2">
            <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
              Alamat Lengkap <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={2}
              value={form.alamat_lengkap}
              onChange={(e) => setForm((p) => ({ ...p, alamat_lengkap: e.target.value }))}
              placeholder="Contoh: Jl. Merdeka No. 10, Ponorogo"
              className={`${focusInputCls} resize-none`}
            />
          </div>
        </div>
      </div>

      {/* Data Pendidikan */}
      <div className={`rounded-2xl border p-5 md:p-6 ${dk ? "border-white/10 bg-white/[0.02]" : "border-slate-100 bg-slate-50/50"}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h4 className={`text-[11px] font-black uppercase tracking-wider ${sub}`}>
            Data Pendidikan ({isMahasiswa ? "Mahasiswa" : "Siswa"})
          </h4>
          {!isKetua && (
            <button
              type="button"
              onClick={handleCopyEducationFromKetua}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10.5px] font-bold transition-colors cursor-pointer ${
                dk ? "bg-[#00A5EC]/15 text-[#00A5EC] hover:bg-[#00A5EC]/25" : "bg-sky-100 text-[#004F9F] hover:bg-sky-200/70"
              }`}
            >
              <Copy className="w-3 h-3" />
              {isMahasiswa ? "Samakan Kampus/Fakultas/Prodi dari Ketua" : "Samakan Sekolah/Kelas/Jurusan dari Ketua"}
            </button>
          )}
        </div>

        {isMahasiswa ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
                NPM / NIM <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={form.npm_nim}
                onChange={(e) => setForm((p) => ({ ...p, npm_nim: e.target.value.replace(/\D/g, "") }))}
                placeholder="Contoh: 21106050012"
                className={focusInputCls}
              />
              {isDuplicateTeamIdentitas && (
                <p className="mt-1 text-[10.5px] font-bold text-red-500">NPM/NIM sudah terpakai di tim ini.</p>
              )}
            </div>
            <div>
              <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
                Semester <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                max="14"
                value={form.semester}
                onChange={(e) => setForm((p) => ({ ...p, semester: e.target.value }))}
                placeholder="Contoh: 5"
                className={focusInputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
                Asal Kampus <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.asal_kampus}
                onChange={(e) => setForm((p) => ({ ...p, asal_kampus: e.target.value }))}
                className={focusInputCls}
              />
            </div>
            <div>
              <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
                Fakultas <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.fakultas}
                onChange={(e) => setForm((p) => ({ ...p, fakultas: e.target.value }))}
                placeholder="Contoh: Fakultas Teknik"
                className={focusInputCls}
              />
            </div>
            <div>
              <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
                Program Studi <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.program_studi}
                onChange={(e) => setForm((p) => ({ ...p, program_studi: e.target.value }))}
                placeholder="Contoh: Teknik Informatika"
                className={focusInputCls}
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
                NISN <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={form.nisn}
                onChange={(e) => setForm((p) => ({ ...p, nisn: e.target.value.replace(/\D/g, "") }))}
                placeholder="Contoh: 0051234567"
                className={focusInputCls}
              />
              {isDuplicateTeamIdentitas && (
                <p className="mt-1 text-[10.5px] font-bold text-red-500">NISN sudah terpakai di tim ini.</p>
              )}
            </div>
            <div>
              <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
                Kelas <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.kelas}
                onChange={(e) => setForm((p) => ({ ...p, kelas: e.target.value }))}
                placeholder="Contoh: XII RPL 1"
                className={focusInputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
                Asal Sekolah <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.asal_sekolah}
                onChange={(e) => setForm((p) => ({ ...p, asal_sekolah: e.target.value }))}
                className={focusInputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={`block text-xs font-bold mb-1.5 ${txt}`}>
                Jurusan <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.jurusan_sekolah}
                onChange={(e) => setForm((p) => ({ ...p, jurusan_sekolah: e.target.value }))}
                placeholder="Contoh: Rekayasa Perangkat Lunak"
                className={focusInputCls}
              />
            </div>
          </div>
        )}
      </div>

      {/* Dokumen Individu */}
      <div>
        <h4 className={`text-[11px] font-black uppercase tracking-wider mb-1 ${sub}`}>
          Berkas Pribadi ({isKetua ? "Ketua Tim" : `Anggota ${urutan}`})
        </h4>
        <p className={`text-[11px] mb-3.5 ${sub}`}>
          Unggah berkas khusus personel ini saja agar ukuran unggahan tetap ringan. Pas Foto bersifat wajib.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {docConfigs.map((cfg) => (
            <DraftDocUploadCard
              key={cfg.key}
              dk={dk}
              txt={txt}
              sub={sub}
              docKey={`member_${urutan}_${cfg.field}`}
              title={cfg.title}
              desc={cfg.desc}
              note={cfg.note}
              wajib={cfg.wajib}
              isImage={cfg.isImage}
              file={files[cfg.key]}
              existingPath={savedMember?.[cfg.field] || ""}
              removed={Boolean(removed[cfg.key])}
              onSelectFile={(f) => {
                setFiles((p) => ({ ...p, [cfg.key]: f }));
                if (!cfg.wajib) {
                  setRemoved((p) => ({ ...p, [cfg.key]: false }));
                }
              }}
              onClearFile={() => {
                setFiles((p) => ({ ...p, [cfg.key]: null }));
                if (!cfg.wajib) {
                  setRemoved((p) => ({ ...p, [cfg.key]: true }));
                }
              }}
              onPreview={setPreviewData}
            />
          ))}
        </div>
      </div>

      <div className={`flex gap-4 pt-6 border-t ${dk ? "border-white/10" : "border-slate-100"}`}>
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
          onClick={handleSaveMember}
          disabled={saving}
          className="flex-[2] flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0B1442] to-[#1E3A8A] py-3 text-xs font-bold text-white shadow-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer hover:brightness-110 transition-all"
        >
          {saving ? (
            <>
              <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Menyimpan...
            </>
          ) : (
            <>
              {submitLabel}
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

const TeamStepPersonel = ({
  dk,
  surface,
  txt,
  sub,
  inputCls,
  kategori,
  jumlahAnggota,
  isKetuaStep = false,
  activeUrutan,
  draft,
  user,
  onSavedDraft,
  onAdvanceAfterSave,
  onBack,
}) => {
  const anggotaList = draft?.anggota || [];
  const currentUrutan = isKetuaStep ? 1 : activeUrutan;
  const savedMember = anggotaList.find((a) => a.urutan_anggota === currentUrutan);
  const ketuaMember = anggotaList.find((a) => a.urutan_anggota === 1);

  const memberSlots = [];
  for (let u = 2; u <= jumlahAnggota; u += 1) {
    const found = anggotaList.find((a) => a.urutan_anggota === u);
    memberSlots.push({ urutan: u, saved: Boolean(found), member: found });
  }

  return (
    <div className={`relative overflow-hidden rounded-2xl border p-6 md:p-8 shadow-xl ${surface}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h3 className={`text-sm font-extrabold ${txt}`}>
            {isKetuaStep ? "Data & Berkas Ketua Tim (Personel 1)" : `Data & Berkas Anggota Tim (${currentUrutan} dari ${jumlahAnggota})`}
          </h3>
          <p className={`text-xs mt-1 ${sub}`}>
            {isKetuaStep
              ? "Anda bertugas sebagai Ketua Tim dan penghubung administrasi kelompok ini."
              : "Isi data setiap anggota satu per satu lalu klik simpan untuk melanjutkan."}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wide px-3 py-1.5 rounded-full ${
            dk ? "bg-emerald-500/15 text-emerald-400" : "bg-emerald-50 text-emerald-700"
          }`}
        >
          <UserCheck className="w-3.5 h-3.5" />
          {isKetuaStep ? "Ketua Tim" : `Anggota ${currentUrutan}`}
        </span>
      </div>

      {/* Indikator status slot Anggota 2..N (non-klik agar isian aktif tidak terhapus) */}
      {!isKetuaStep && (
        <div className={`mb-6 rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-2 select-none ${dk ? "border-white/10 bg-white/[0.02]" : "border-slate-200/70 bg-slate-50"}`}>
          <div className="flex flex-wrap items-center gap-2">
            {memberSlots.map((slot) => {
              const active = slot.urutan === currentUrutan;
              return (
                <div
                  key={slot.urutan}
                  aria-current={active ? "step" : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold border transition-all ${
                    active
                      ? "border-[#004F9F] bg-[#004F9F] text-white shadow-sm"
                      : slot.saved
                      ? dk
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                        : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : dk
                      ? "border-white/10 text-slate-400"
                      : "border-slate-200 bg-white text-slate-500"
                  }`}
                >
                  {slot.saved ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 opacity-70" />
                  )}
                  <span>
                    Anggota {slot.urutan}
                    {slot.member?.nama_lengkap ? `: ${slot.member.nama_lengkap.split(" ")[0]}` : ""}
                  </span>
                </div>
              );
            })}
          </div>

          <span className={`text-[10.5px] font-semibold ${sub}`}>
            Pengisian berurutan · klik tombol Simpan di bawah untuk melanjutkan
          </span>
        </div>
      )}

      <PersonelFormInner
        key={`${currentUrutan}_${savedMember?.id || "new"}_${savedMember?.updated_at || ""}`}
        dk={dk}
        txt={txt}
        sub={sub}
        inputCls={inputCls}
        urutan={currentUrutan}
        jumlahAnggota={jumlahAnggota}
        isKetuaStep={isKetuaStep}
        kategori={kategori}
        draft={draft}
        savedMember={savedMember}
        ketuaMember={ketuaMember}
        user={user}
        onSavedDraft={onSavedDraft}
        onAdvanceAfterSave={onAdvanceAfterSave}
        onBack={onBack}
      />
    </div>
  );
};

export default TeamStepPersonel;
