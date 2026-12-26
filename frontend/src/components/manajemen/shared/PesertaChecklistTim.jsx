import { Check, Users } from "lucide-react";
import { getFileUrl } from "../../../utils/fileUrl";
import { groupByTim } from "../../../utils/teamGrouping";
import { TeamRolePill } from "./TeamBadge";

/**
 * Daftar checklist peserta untuk sasaran "spesifik" pada Form Materi & Tugas Mentor.
 * Mengelompokkan peserta tim dengan tombol sekali klik "Pilih 1 Tim" sekaligus
 * tetap mendukung pemilihan individu per anggota.
 */
const PesertaChecklistTim = ({
  items = [],
  selectedIds = [],
  onToggleId,
  onToggleGroup,
  isDark = false,
}) => {
  const groups = groupByTim(items, (p) => p.id);
  const timGroups = groups.filter((g) => g.isTim && g.members.length > 1);
  const singleRows = groups
    .filter((g) => !g.isTim || g.members.length <= 1)
    .map((g) => g.anchor);

  const handleToggleTeam = (group) => {
    const memberIds = group.members.map((m) => m.id);
    if (typeof onToggleGroup === "function") {
      onToggleGroup(memberIds);
      return;
    }
    const allSelected = memberIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      memberIds.forEach((id) => {
        if (selectedIds.includes(id)) onToggleId(id);
      });
    } else {
      memberIds.forEach((id) => {
        if (!selectedIds.includes(id)) onToggleId(id);
      });
    }
  };

  const renderPesertaCard = (p, showRoleBadge = false) => {
    const isChecked = selectedIds.includes(p.id);
    const isMhs = (p.kategori_pendaftar || "").toLowerCase() === "mahasiswa";

    return (
      <div
        key={p.id}
        onClick={() => onToggleId(p.id)}
        className={`group/item relative flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all duration-200 ${
          isChecked
            ? "border-[#004F9F]/40 bg-blue-50/50 dark:bg-[#004F9F]/10 dark:border-[#00A5EC]/30 ring-1 ring-[#004F9F]/20 shadow-2xs"
            : isDark
              ? "border-white/5 bg-slate-800/40 hover:bg-slate-800 hover:border-white/10"
              : "border-slate-200/80 bg-white hover:bg-slate-50/70 hover:border-slate-300"
        }`}
      >
        <div
          className={`w-5 h-5 rounded-lg flex items-center justify-center border-2 transition-all duration-200 shrink-0 ${
            isChecked
              ? "bg-[#004F9F] border-[#004F9F] dark:bg-[#00A5EC] dark:border-[#00A5EC] text-white shadow-xs shadow-[#004F9F]/30 scale-105"
              : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 group-hover/item:border-[#004F9F]/60"
          }`}
        >
          {isChecked && <Check className="w-3.5 h-3.5 stroke-[3] text-white" />}
        </div>

        <div className="h-8.5 w-8.5 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center overflow-hidden shrink-0 border border-slate-200/60 dark:border-white/10">
          {p.foto_profil ? (
            <img
              src={getFileUrl(p.foto_profil)}
              alt={p.nama}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-[11px] font-bold text-slate-500">
              {p.nama?.charAt(0) || "P"}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 pr-16">
          <div className="flex items-center gap-1 flex-wrap">
            <span className="block text-xs font-bold text-slate-800 dark:text-slate-200 truncate leading-tight">
              {p.nama}
            </span>
            {showRoleBadge && <TeamRolePill item={p} isDark={isDark} />}
          </div>
          <span className="block text-[10.5px] text-slate-400 truncate mt-0.5">
            {p.institusi || p.posisi_bidang || "Peserta Magang"}
          </span>
        </div>

        <span
          className={`absolute top-2.5 right-2.5 text-[8.5px] font-extrabold px-1.5 py-0.5 rounded-md tracking-wider uppercase border transition-colors ${
            isMhs
              ? "bg-blue-50 text-[#004F9F] border-blue-200/70 dark:bg-blue-950/60 dark:text-[#00A5EC] dark:border-blue-800/40"
              : "bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/40"
          }`}
        >
          {isMhs ? "Mahasiswa" : "Siswa"}
        </span>
      </div>
    );
  };

  return (
    <div className="space-y-3 max-h-64 overflow-y-auto pr-1 custom-modal-scrollbar">
      {timGroups.map((group) => {
        const memberIds = group.members.map((m) => m.id);
        const selectedCount = memberIds.filter((id) => selectedIds.includes(id)).length;
        const allSelected = selectedCount === memberIds.length;

        return (
          <div
            key={group.key}
            className={`rounded-2xl border p-2.5 space-y-2 ${
              isDark
                ? "border-sky-500/25 bg-sky-950/15"
                : "border-sky-200/80 bg-sky-50/45"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <Users className={`w-3.5 h-3.5 shrink-0 ${isDark ? "text-sky-400" : "text-[#004F9F]"}`} />
                <span className={`text-[11px] font-black truncate ${isDark ? "text-sky-300" : "text-[#004F9F]"}`}>
                  Tim {group.kodeTim} ({group.members.length} orang)
                </span>
                <span className="text-[10px] font-semibold text-slate-400">
                  · {selectedCount}/{group.members.length} dipilih
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleToggleTeam(group)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-extrabold cursor-pointer transition-colors ${
                  allSelected
                    ? isDark
                      ? "bg-white/10 text-slate-200 hover:bg-white/20"
                      : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                    : isDark
                      ? "bg-[#00A5EC]/20 text-sky-300 hover:bg-[#00A5EC]/30"
                      : "bg-[#004F9F] text-white hover:bg-[#0B1442]"
                }`}
              >
                <Check className="w-3 h-3" />
                {allSelected ? "Lepas 1 Tim" : "Pilih 1 Tim"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {group.members.map((m) => renderPesertaCard(m, true))}
            </div>
          </div>
        );
      })}

      {singleRows.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {singleRows.map((p) => renderPesertaCard(p, Boolean(p.kelompok_id)))}
        </div>
      )}
    </div>
  );
};

export default PesertaChecklistTim;
