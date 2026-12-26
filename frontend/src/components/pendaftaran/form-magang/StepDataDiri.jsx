import { getMaxBirthDateStr, validateTanggalLahir } from "../../../utils/dateValidation";

const UserIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M17.982 18.725A7.488 7.488 0 0 0 12 15.75a7.488 7.488 0 0 0-5.982 2.975m11.963 0a9 9 0 1 0-11.963 0m11.963 0A8.966 8.966 0 0 1 12 21a8.966 8.966 0 0 1-5.982-2.275M15 9.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
  </svg>
);
const MapPinSmallIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
  </svg>
);
const CakeIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8.25v-1.5m0 1.5c-1.355 0-2.697.056-4.024.166C6.845 8.51 6 9.473 6 10.608v2.513m6-4.87c1.355 0 2.697.055 4.024.165C17.155 8.51 18 9.473 18 10.608v2.513m-12 0v-2.513c0-.984.816-1.784 1.8-1.784M6 13.121v6.379h12v-6.38m-12 0h12M9 6.75V5.25a3 3 0 1 1 6 0v1.5" />
  </svg>
);
const GenderIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
  </svg>
);
const MailIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75" />
  </svg>
);
const PhoneIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 4.5v2.25Z" />
  </svg>
);
const HomeIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 21v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21m0 0h4.5V10.75M8.25 21H3.75V10.75M2.25 12l8.955-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v.75" />
  </svg>
);
const CapIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.436 60.436 0 0 0-.491 6.347A48.62 48.62 0 0 1 12 20.904a48.62 48.62 0 0 1 8.232-4.41 60.46 60.46 0 0 0-.491-6.347m-15.482 0a50.636 50.636 0 0 0-2.658-.813A59.906 59.906 0 0 1 12 3.493a59.903 59.903 0 0 1 10.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.717 50.717 0 0 1 12 13.489a50.702 50.702 0 0 1 7.74-3.342M6.75 15a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm0 0v-3.675A55.378 55.378 0 0 1 12 8.443m-7.007 11.55A5.981 5.981 0 0 0 6.75 15.75v-1.5" />
  </svg>
);
const SchoolIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
  </svg>
);
const InfoIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-3.5 h-3.5 shrink-0">
    <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
  </svg>
);

const SectionLabel = ({ sub, children }) => (
  <h4 className={`text-[10px] font-black uppercase tracking-wider mb-4 flex items-center gap-2 ${sub}`}>
    <span className="h-1.5 w-1.5 rounded-full bg-[#00A5EC]" />
    {children}
  </h4>
);

const FieldWithIcon = ({ dk, icon, label, wajib, span, children }) => (
  <div className={span ? "sm:col-span-2" : ""}>
    <label className="text-xs font-bold uppercase tracking-wide flex items-center gap-2 mb-1.5">
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${dk ? "bg-white/5 text-[#00A5EC]" : "bg-[#00A5EC]/10 text-[#004F9F]"}`}>
        {icon}
      </span>
      {label} {wajib && <span className="text-red-500">*</span>}
    </label>
    {children}
  </div>
);

const StepDataDiri = ({ dk, surface, txt, sub, inputCls, kategori, form, setForm, onNext, onBack }) => {
  const maxBirthDate = getMaxBirthDateStr();
  const tglLahirCheck = form.tanggal_lahir
    ? validateTanggalLahir(form.tanggal_lahir)
    : { valid: false, message: "" };
  const isValid = form.nama_lengkap && form.email && form.nomor_hp && form.alamat_lengkap && form.tempat_lahir && tglLahirCheck.valid && form.jenis_kelamin;
  const isMahasiswa = kategori === "mahasiswa";

  const handleNomorHpChange = (e) => {
    const onlyDigits = e.target.value.replace(/\D/g, "");
    setForm(p => ({ ...p, nomor_hp: onlyDigits }));
  };

  const focusInputCls = `${inputCls} !mt-0 transition-all duration-200 focus:shadow-[0_0_0_4px_rgba(0,165,236,0.12)]`;

  return (
    <div className={`relative overflow-hidden rounded-2xl border p-6 md:p-8 shadow-xl ${surface}`}>
      {/* Dekorasi blur di pojok */}
      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#00A5EC]/5 blur-3xl pointer-events-none" />
      <div className="absolute -left-16 bottom-0 h-48 w-48 rounded-full bg-[#004F9F]/5 blur-3xl pointer-events-none" />

      <div className="relative flex items-start justify-between gap-3 mb-1">
        <div>
          <h3 className={`text-sm font-extrabold ${txt}`}>Data Diri</h3>
          <p className={`text-xs mt-1 ${sub}`}>Isi data pribadi Anda sesuai identitas resmi. Semua kolom wajib diisi.</p>
        </div>
        <span className={`shrink-0 inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wide px-3 py-1.5 rounded-full ${
          dk ? "bg-gradient-to-br from-[#00A5EC]/20 to-[#004F9F]/20 text-[#00A5EC] ring-1 ring-[#00A5EC]/20" : "bg-gradient-to-br from-[#00A5EC]/10 to-[#004F9F]/10 text-[#004F9F] ring-1 ring-[#004F9F]/10"
        }`}>
          {isMahasiswa ? <CapIcon /> : <SchoolIcon />}
          {isMahasiswa ? "Mahasiswa" : "Siswa"}
        </span>
      </div>

      {/* Card Identitas */}
      <div className={`relative mt-6 rounded-2xl border p-5 md:p-6 ${dk ? "border-white/10 bg-white/[0.02]" : "border-slate-100 bg-slate-50/50"}`}>
        <SectionLabel sub={sub}>Identitas Pribadi</SectionLabel>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FieldWithIcon dk={dk} icon={<UserIcon />} label="Nama Lengkap" wajib span>
            <input type="text" placeholder="Contoh: Ahmad Fauzi Rahman" value={form.nama_lengkap} onChange={e => setForm(p => ({ ...p, nama_lengkap: e.target.value }))} required className={focusInputCls} />
          </FieldWithIcon>
          <FieldWithIcon dk={dk} icon={<MapPinSmallIcon />} label="Tempat Lahir" wajib>
            <input type="text" placeholder="Contoh: Ponorogo" value={form.tempat_lahir} onChange={e => setForm(p => ({ ...p, tempat_lahir: e.target.value }))} required className={focusInputCls} />
          </FieldWithIcon>
          <FieldWithIcon dk={dk} icon={<CakeIcon />} label="Tanggal Lahir" wajib>
            <input type="date" max={maxBirthDate} value={form.tanggal_lahir} onChange={e => setForm(p => ({ ...p, tanggal_lahir: e.target.value }))} required className={focusInputCls} />
            {form.tanggal_lahir && !tglLahirCheck.valid ? (
              <p className="mt-1.5 text-[10.5px] font-bold text-red-500">
                {tglLahirCheck.message}
              </p>
            ) : (
              <p className={`mt-1.5 text-[10px] ${dk ? "text-slate-400" : "text-slate-500"}`}>
                Usia minimal pendaftar 15 tahun dan tidak boleh memilih tanggal masa depan.
              </p>
            )}
          </FieldWithIcon>
          <FieldWithIcon dk={dk} icon={<GenderIcon />} label="Jenis Kelamin" wajib span>
            <div className="flex gap-3">
              {["Laki-laki", "Perempuan"].map(g => (
                <button
                  type="button"
                  key={g}
                  onClick={() => setForm(p => ({ ...p, jenis_kelamin: g }))}
                  className={`flex-1 rounded-xl border-2 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                    form.jenis_kelamin === g
                      ? "border-[#004F9F] bg-[#00A5EC]/10 text-[#004F9F]"
                      : dk ? "border-white/10 text-slate-400 hover:border-white/20" : "border-slate-200 text-slate-500 hover:border-slate-300"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </FieldWithIcon>
        </div>
      </div>

      {/* Card Kontak */}
      <div className={`relative mt-6 rounded-2xl border p-5 md:p-6 ${dk ? "border-white/10 bg-white/[0.02]" : "border-slate-100 bg-slate-50/50"}`}>
        <SectionLabel sub={sub}>Kontak</SectionLabel>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FieldWithIcon dk={dk} icon={<MailIcon />} label="Email" wajib>
            <input type="email" placeholder="nama@email.com" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} required className={focusInputCls} />
            <p className={`mt-1.5 flex items-start gap-1.5 text-[10px] leading-relaxed ${dk ? "text-slate-400" : "text-slate-500"}`}>
              <InfoIcon />
              <span>
                <strong className={dk ? "text-slate-200" : "text-slate-700"}>
                  Pastikan email yang Anda masukkan aktif
                </strong>
                , karena hasil seleksi akan dikirimkan melalui email ini.
              </span>
            </p>
          </FieldWithIcon>
          <FieldWithIcon dk={dk} icon={<PhoneIcon />} label="Nomor HP" wajib>
            <input type="tel" inputMode="numeric" placeholder="081234567890" value={form.nomor_hp} onChange={handleNomorHpChange} required className={focusInputCls} />
          </FieldWithIcon>
          <FieldWithIcon dk={dk} icon={<HomeIcon />} label="Alamat Lengkap" wajib span>
            <textarea rows={3} placeholder="Contoh: Jl. Merdeka No. 10, RT 02/RW 05, Kelurahan Tonatan, Ponorogo" value={form.alamat_lengkap} onChange={e => setForm(p => ({ ...p, alamat_lengkap: e.target.value }))} required className={`${focusInputCls} resize-none`} />
          </FieldWithIcon>
        </div>
      </div>

      <div className={`relative flex gap-4 pt-6 mt-6 border-t ${dk ? "border-white/10" : "border-slate-100"}`}>
        <button
          type="button"
          onClick={onBack}
          className={`group flex-1 flex items-center justify-center gap-2 rounded-full border py-3 text-xs font-bold cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:scale-95 active:translate-y-0 ${dk ? "border-white/10 text-slate-400 hover:bg-white/5" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
          </svg>
          Kembali
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={!isValid}
          className="group flex-[2] flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0B1442] to-[#1E3A8A] py-3 text-xs font-bold text-white shadow-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-all duration-200 hover:shadow-xl hover:brightness-110 hover:-translate-y-0.5 active:scale-95 active:translate-y-0 disabled:hover:shadow-lg disabled:hover:translate-y-0 disabled:hover:brightness-100"
        >
          Lanjutkan
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default StepDataDiri;