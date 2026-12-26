import { useState, useEffect } from "react";
import { X, UserCog, Check, Loader2, Sparkles, Building2, Users2, Users, Lock, Ban } from "lucide-react";
import { getAllAkun, assignMentorPeserta } from "../../../../services/adminService";
import { toastSuccess, toastError } from "../../../../utils/swal";
import { getFileUrl } from "../../../../utils/fileUrl";
import { TeamRolePill } from "../../shared/TeamBadge";

const getInitials = (nama) => (nama || "?").split(" ").slice(0, 2).map((s) => s[0]).join("").toUpperCase();

const AssignMentorModal = ({
  peserta,
  teamMembers = null,
  defaultApplyToTeam = true,
  onClose,
  onUpdated,
  isDark,
}) => {
  const activeTeamPeers = (() => {
    const raw =
      Array.isArray(teamMembers) && teamMembers.length > 0
        ? teamMembers
        : Array.isArray(peserta?.rekan_tim)
          ? peserta.rekan_tim
          : [];
    return raw.filter((m) => m.status_magang !== "selesai");
  })();
  const hasTeamPeers = Boolean(peserta?.kelompok_id) && activeTeamPeers.length > 1;

  const [mentorList, setMentorList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMentorId, setSelectedMentorId] = useState(peserta.mentor_id || null);
  const [terapkanKeTim, setTerapkanKeTim] = useState(hasTeamPeers && defaultApplyToTeam);
  const [saving, setSaving] = useState(false);

  const hitungKursiTambahan = (mentorId) => {
    if (!mentorId) return 0;
    if (hasTeamPeers && terapkanKeTim) {
      return activeTeamPeers.filter((m) => (m.mentor_id ?? null) !== mentorId).length;
    }
    return peserta.mentor_id === mentorId ? 0 : 1;
  };

  useEffect(() => {
    const fn = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", fn);
    return () => document.removeEventListener("keydown", fn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      getAllAkun()
        .then((res) => {
          const mentors = (res.data.data || []).filter(
            (u) => u.role === "mentor" && u.bidang_nama === peserta.bidang
          );
          setMentorList(mentors);
        })
        .catch(() => setMentorList([]))
        .finally(() => setLoading(false));
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async () => {
    if (selectedMentorId) {
      const chosen = mentorList.find((m) => m.id === selectedMentorId);
      if (chosen) {
        const kap = chosen.kapasitas_bimbingan ?? 0;
        const terisi = chosen.jumlah_bimbingan ?? 0;
        const butuh = hitungKursiTambahan(chosen.id);
        if (kap > 0 && terisi + butuh > kap && butuh > 0) {
          toastError(
            butuh > 1
              ? `Kuota bimbingan mentor ${chosen.nama} tidak mencukupi untuk ${butuh} anggota tim tambahan (${terisi}/${kap} terisi). Pilih mentor lain atau matikan opsi terapkan ke seluruh tim.`
              : `Kuota bimbingan mentor ${chosen.nama} sudah penuh (${terisi}/${kap} peserta). Silakan pilih mentor lain.`
          );
          return;
        }
      }
    }

    setSaving(true);
    try {
      const res = await assignMentorPeserta(peserta.id, {
        mentor_id: selectedMentorId,
        terapkan_ke_tim: hasTeamPeers ? terapkanKeTim : false,
      });
      toastSuccess(res?.data?.message || "Mentor pembimbing berhasil diperbarui");
      onUpdated();
      onClose();
    } catch (err) {
      toastError(err.response?.data?.message || "Gagal memperbarui mentor pembimbing.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-md p-3 sm:p-4" onClick={onClose}>
      <div
        className={`w-full max-w-sm sm:max-w-2xl max-h-[88vh] rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-[modalFadeUp_0.3s_ease-out] ${
          isDark ? "border-white/10 bg-[#161b22]" : "border-slate-200 bg-white"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#0B1442] via-[#101F5C] to-[#1E3A8A] px-3.5 sm:px-6 py-3 sm:py-6 shrink-0">
          <div className="absolute -right-8 -top-8 h-36 w-36 rounded-full bg-[#00A5EC]/20 blur-3xl pointer-events-none" />
          <div className="absolute left-1/3 -bottom-16 h-32 w-32 rounded-full bg-white/5 blur-2xl pointer-events-none" />
          <UserCog className="absolute right-7 sm:right-12 top-1/2 -translate-y-1/2 w-17 h-17 sm:w-24 sm:h-24 opacity-[0.07] text-sky-300 pointer-events-none rotate-6" strokeWidth={1} />

          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-2 sm:gap-3.5">
              <span className="relative flex h-7.5 w-7.5 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-lg sm:rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md shadow-lg">
                <UserCog className="w-3.5 h-3.5 sm:w-5.5 sm:h-5.5 text-white" />
                <span className="absolute -inset-1 rounded-lg sm:rounded-2xl border-2 border-[#00A5EC]/30 animate-pulse" />
              </span>
              <div>
                <div className="inline-flex items-center gap-1 text-[7.5px] sm:text-[9px] font-bold uppercase tracking-widest text-[#00A5EC] mb-0.5 sm:mb-1 bg-white/5 border border-white/10 rounded-full px-2 py-0.5">
                  <Sparkles className="w-2 h-2 sm:w-2.5 sm:h-2.5 animate-pulse" />
                  Penugasan Mentor
                </div>
                <h3 className="text-xs sm:text-base font-black text-white leading-tight">Tentukan Mentor</h3>
                <p className="text-[9px] sm:text-[11px] text-white/60 mt-0.5 truncate max-w-[190px] sm:max-w-[280px]">Untuk {peserta.nama}</p>
              </div>
            </div>
            <button onClick={onClose} className="flex h-6 w-6 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg text-white/60 hover:text-white hover:bg-white/10 hover:rotate-90 transition-all duration-300 cursor-pointer">
              <X className="w-3.5 h-3.5 sm:w-4.5 sm:h-4.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          <div
            className={`flex items-center gap-2 sm:gap-2.5 rounded-xl border p-2.5 sm:p-3.5 ${
              hasTeamPeers ? "mb-2.5 sm:mb-3" : "mb-3 sm:mb-5"
            } animate-[fadeslide_0.3s_ease-out] ${
              isDark
                ? "border-[#00A5EC]/20 bg-[#00A5EC]/10 text-sky-300"
                : "border-[#004F9F]/15 bg-gradient-to-r from-[#0B1442]/5 via-[#004F9F]/10 to-[#00A5EC]/10 text-[#004F9F]"
            }`}
            style={{ animationDelay: "0ms", animationFillMode: "backwards" }}
          >
            <Building2 className={`w-3.5 h-3.5 shrink-0 ${isDark ? "text-sky-300" : "text-[#004F9F]"}`} />
            <p className="text-[9.5px] sm:text-[11px] leading-relaxed">
              Hanya menampilkan mentor dari bidang <b>{peserta.bidang || "-"}</b>, sesuai bidang peserta ini.
            </p>
          </div>

          {hasTeamPeers && (
            <div
              className={`rounded-xl border p-2.5 sm:p-3.5 mb-3 sm:mb-5 transition-colors ${
                terapkanKeTim
                  ? isDark
                    ? "border-sky-500/35 bg-sky-500/10"
                    : "border-[#004F9F]/30 bg-sky-50/70"
                  : isDark
                    ? "border-white/10 bg-white/[0.03]"
                    : "border-slate-200 bg-slate-50/60"
              }`}
            >
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={terapkanKeTim}
                  onChange={(e) => setTerapkanKeTim(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#004F9F] focus:ring-[#00A5EC] cursor-pointer shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-[10.5px] sm:text-xs font-extrabold ${isDark ? "text-slate-100" : "text-[#0B1442]"}`}>
                      Terapkan mentor ke seluruh anggota tim ({activeTeamPeers.length} orang)
                    </span>
                    <span className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                      isDark ? "bg-sky-500/20 text-sky-300" : "bg-white text-[#004F9F] border border-sky-200"
                    }`}>
                      <Users className="w-2.5 h-2.5" />
                      {peserta.kode_tim || `TIM-${peserta.kelompok_id}`}
                    </span>
                  </div>
                  <p className={`mt-0.5 text-[9.5px] sm:text-[10.5px] leading-relaxed ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    {terapkanKeTim
                      ? "Satu tim akan otomatis dibimbing oleh mentor yang sama. Matikan centang ini jika ingin menetapkan mentor berbeda untuk peserta ini saja."
                      : `Hanya akan memperbarui mentor untuk ${peserta.nama} saja.`}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {activeTeamPeers.map((peer, idx) => (
                      <span
                        key={peer.pendaftaran_id || peer.id || idx}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[9.5px] font-semibold ${
                          isDark ? "border-white/10 bg-[#161b22] text-slate-300" : "border-slate-200/80 bg-white text-slate-700"
                        }`}
                      >
                        <TeamRolePill item={{ ...peer, kelompok_id: peserta.kelompok_id }} isDark={isDark} />
                        <span>{peer.nama}</span>
                        {peer.mentor_nama && (
                          <span className="text-[9px] text-emerald-500 font-bold">· {peer.mentor_nama}</span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              </label>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 sm:py-14 text-xs text-slate-400">
              <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin text-[#00A5EC]" />
              Memuat daftar mentor...
            </div>
          ) : mentorList.length === 0 ? (
            <div
              className={`rounded-2xl border border-dashed p-4 sm:p-6 text-center animate-[fadeslide_0.3s_ease-out] ${
                isDark ? "border-white/10 bg-white/5" : "border-slate-200 bg-slate-50/70"
              }`}
              style={{ animationDelay: "60ms", animationFillMode: "backwards" }}
            >
              <span className={`mx-auto mb-2 flex h-8 w-8 sm:h-11 sm:w-11 items-center justify-center rounded-xl sm:rounded-2xl ${
                isDark ? "bg-white/5 text-slate-400" : "bg-slate-100 text-slate-300"
              }`}>
                <Users2 className="w-4 h-4 sm:w-5 sm:h-5" />
              </span>
              <p className={`text-[10.5px] sm:text-xs font-semibold ${isDark ? "text-slate-300" : "text-slate-500"}`}>Belum ada mentor di bidang ini.</p>
              <p className="text-[9px] sm:text-[10.5px] text-slate-400 mt-0.5 sm:mt-1">Tugaskan mentor ke bidang "{peserta.bidang}" terlebih dahulu lewat menu Kelola Mentor.</p>
            </div>
          ) : (
            <div className="space-y-2 sm:space-y-3">
              {selectedMentorId !== null && (
                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedMentorId(null)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg sm:rounded-xl border border-dashed border-red-300 dark:border-red-500/30 bg-red-50/50 dark:bg-red-500/10 py-1.5 sm:py-2.5 text-[9.5px] sm:text-[11px] font-bold text-red-500 hover:border-red-400 hover:bg-red-50 hover:shadow-sm hover:-translate-y-0.5 transition-all duration-200 cursor-pointer animate-[fadeslide_0.2s_ease-out]"
                  >
                    <X className="w-3 h-3" />
                    Batalkan pilihan mentor
                  </button>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-3 max-h-80 sm:max-h-96 overflow-y-auto p-0.5">
                {mentorList.map((m, i) => {
                  const checked = selectedMentorId === m.id;
                  const fotoUrl = getFileUrl(m.foto_profil);
                  const kapasitas = m.kapasitas_bimbingan ?? 0;
                  const terisi = m.jumlah_bimbingan ?? 0;
                  const isUnlimited = kapasitas === 0;
                  const butuhKursi = hitungKursiTambahan(m.id);
                  const isCurrentlyAssigned = peserta.mentor_id === m.id && butuhKursi === 0;
                  const isFull = !isUnlimited && terisi + butuhKursi > kapasitas && butuhKursi > 0;
                  const isShortForTeam = isFull && terisi < kapasitas;

                  const handleClick = () => {
                    if (isFull) {
                      toastError(
                        isShortForTeam
                          ? `Kuota mentor ${m.nama} hanya tersisa ${Math.max(0, kapasitas - terisi)} kursi, sedangkan tim butuh ${butuhKursi} kursi.`
                          : `Kuota bimbingan mentor ${m.nama} sudah penuh (${terisi}/${kapasitas} peserta). Silakan pilih mentor lain.`
                      );
                      return;
                    }
                    setSelectedMentorId(checked ? null : m.id);
                  };

                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={handleClick}
                      disabled={isFull}
                      className={`group relative flex items-center gap-2 sm:gap-3 rounded-xl sm:rounded-2xl border p-2 sm:p-3.5 text-left transition-all duration-200 animate-[fadeslide_0.25s_ease-out] ${
                        isFull
                          ? isDark
                            ? "border-red-500/20 bg-red-950/10 opacity-60 cursor-not-allowed"
                            : "border-red-200 bg-red-50/40 opacity-70 cursor-not-allowed"
                          : checked
                          ? isDark
                            ? "border-[#00A5EC]/50 bg-[#00A5EC]/15 shadow-sm cursor-pointer hover:-translate-y-0.5"
                            : "border-[#004F9F]/50 bg-gradient-to-br from-[#0B1442]/5 via-[#004F9F]/10 to-[#00A5EC]/10 shadow-md cursor-pointer hover:-translate-y-0.5"
                          : isDark
                          ? "border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10 cursor-pointer hover:-translate-y-0.5"
                          : "border-slate-200 bg-slate-50/70 hover:border-[#004F9F]/40 hover:bg-white cursor-pointer hover:-translate-y-0.5"
                      }`}
                      style={{ animationDelay: `${100 + i * 50}ms`, animationFillMode: "backwards" }}
                    >
                      {fotoUrl ? (
                        <img src={fotoUrl} alt={m.nama} className="h-8 w-8 sm:h-11 sm:w-11 rounded-full object-cover border-2 border-white dark:border-slate-700 shadow-sm ring-1 ring-slate-200 dark:ring-white/10 shrink-0 transition-transform duration-200 group-hover:scale-105" />
                      ) : (
                        <span className="flex h-8 w-8 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0B1442] to-[#00A5EC] text-white text-[9px] sm:text-[11px] font-black shadow-sm transition-transform duration-200 group-hover:scale-105">
                          {getInitials(m.nama)}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className={`text-[10.5px] sm:text-xs font-bold truncate ${isDark ? "text-slate-100" : "text-slate-700"}`}>{m.nama}</p>
                          {isCurrentlyAssigned && (
                            <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[7.5px] sm:text-[8.5px] font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                              Saat Ini
                            </span>
                          )}
                        </div>
                        <p className="text-[8.5px] sm:text-[10px] text-slate-400 truncate">{m.jabatan || m.email}</p>
                        
                        {/* Status Kuota Bimbingan */}
                        <div className="mt-1 flex items-center gap-1">
                          {isFull ? (
                            <span className="inline-flex items-center gap-1 text-[8px] sm:text-[9.5px] font-extrabold text-red-600 dark:text-red-400 bg-red-100/80 dark:bg-red-500/20 px-1.5 py-0.5 rounded-md">
                              <Ban className="w-2.5 h-2.5 shrink-0" />
                              {isShortForTeam
                                ? `Kurang Kuota Tim (Butuh ${butuhKursi}, sisa ${Math.max(0, kapasitas - terisi)})`
                                : `Penuh (${terisi}/${kapasitas})`}
                            </span>
                          ) : isUnlimited ? (
                            <span className="inline-flex items-center gap-1 text-[8px] sm:text-[9.5px] font-bold text-sky-600 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 px-1.5 py-0.5 rounded-md">
                              Tanpa Batas · {terisi} aktif
                            </span>
                          ) : (
                            <span className={`inline-flex items-center gap-1 text-[8px] sm:text-[9.5px] font-bold px-1.5 py-0.5 rounded-md ${
                              terisi / kapasitas >= 0.7
                                ? "text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10"
                                : "text-emerald-600 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10"
                            }`}>
                              {terisi}/{kapasitas} peserta (Sisa {kapasitas - terisi})
                            </span>
                          )}
                        </div>
                      </div>

                      <span
                        className={`flex h-4 w-4 sm:h-5.5 sm:w-5.5 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200 ${
                          isFull
                            ? "border-red-300 bg-red-50 dark:border-red-500/30 dark:bg-red-950/30 text-red-400"
                            : checked
                            ? isDark
                              ? "border-[#00A5EC] bg-[#00A5EC] scale-110"
                              : "border-[#004F9F] bg-gradient-to-br from-[#0B1442] to-[#004F9F] scale-110"
                            : isDark
                            ? "border-white/20 bg-white/5 group-hover:border-white/30"
                            : "border-slate-300 bg-white group-hover:border-[#004F9F]/60"
                        }`}
                      >
                        {isFull ? (
                          <Lock className="w-2 h-2 sm:w-2.5 sm:h-2.5" />
                        ) : (
                          <Check className="w-2 h-2 sm:w-3 sm:h-3 text-white transition-transform duration-200" strokeWidth={3} />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className={`flex items-center gap-2 sm:gap-3 border-t px-3.5 sm:px-6 py-2 sm:py-4 shrink-0 ${
          isDark ? "border-white/10 bg-[#1a202c]/30" : "border-slate-100 bg-slate-50/50"
        }`}>
          <button
            onClick={onClose}
            className={`group flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg sm:rounded-xl border py-1.5 sm:py-2.5 text-[10px] sm:text-xs font-bold transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer ${
              isDark
                ? "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:border-white/20"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:border-slate-300 hover:shadow-sm"
            }`}
          >
            Batal
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="group relative flex-[1.5] inline-flex items-center justify-center gap-1.5 sm:gap-2 overflow-hidden rounded-lg sm:rounded-xl bg-gradient-to-r from-[#0B1442] to-[#1E3A8A] py-1.5 sm:py-2.5 text-[10px] sm:text-xs font-bold text-white shadow-md transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 active:scale-95 disabled:opacity-60 disabled:hover:translate-y-0 disabled:cursor-not-allowed cursor-pointer"
          >
            <span className="absolute inset-0 -translate-x-full bg-white/10 skew-x-12 group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
            {saving ? (
              <Loader2 className="relative w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin" />
            ) : (
              <Check className="relative w-3 h-3 sm:w-3.5 sm:h-3.5 transition-transform duration-300 group-hover:scale-125 group-hover:rotate-12" />
            )}
            <span className="relative">{saving ? "Menyimpan..." : "Simpan"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default AssignMentorModal;