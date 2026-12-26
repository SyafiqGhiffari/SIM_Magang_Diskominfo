import { Users, Crown, ChevronDown } from "lucide-react";
import {
  getMemberDisplayName,
  getTeamRoleLabel,
  isTeamLeader,
} from "../../../utils/teamGrouping";

/**
 * Badge ringkas identitas tim yang konsisten di seluruh Portal Admin & Mentor.
 * Dipakai pada baris utama maupun baris log kronologis (presensi harian, izin, chat).
 */
export const TeamBadge = ({
  item,
  kodeTim,
  memberCount,
  isDark = false,
  showRole = false,
  showChevron = false,
  isExpanded = false,
  onClick,
  className = "",
  size = "sm",
}) => {
  if (!item?.kelompok_id && !kodeTim) return null;

  const labelKode =
    kodeTim || item?.kode_tim || (item?.kelompok_id ? `TIM-${item.kelompok_id}` : "Tim");
  const total =
    Number(memberCount) ||
    Number(item?.jumlah_anggota_tim) ||
    (Array.isArray(item?.rekan_tim) ? item.rekan_tim.length : 0);
  const roleLabel = showRole ? getTeamRoleLabel(item, true) : "";
  const isKetua = isTeamLeader(item);

  const baseColor = isDark
    ? "bg-sky-500/15 text-sky-300 border border-sky-400/25"
    : "bg-sky-50 text-[#004F9F] border border-sky-200/80";

  const interactiveColor = onClick
    ? isDark
      ? "hover:bg-sky-500/25 cursor-pointer"
      : "hover:bg-sky-100 cursor-pointer"
    : "";

  const sizeClass =
    size === "xs"
      ? "px-1.5 py-0.5 text-[9px] gap-1"
      : "px-2 py-0.5 text-[10px] gap-1";

  const Tag = onClick ? "button" : "span";

  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      title={
        onClick
          ? isExpanded
            ? "Tutup rincian anggota tim"
            : "Lihat rincian anggota tim"
          : `Anggota Tim ${labelKode}`
      }
      className={`inline-flex items-center rounded-full font-extrabold tracking-wide shrink-0 transition-colors ${sizeClass} ${baseColor} ${interactiveColor} ${className}`}
    >
      <Users className={size === "xs" ? "w-2.5 h-2.5 shrink-0" : "w-3 h-3 shrink-0"} />
      <span>{labelKode}</span>
      {total > 0 && !showRole && (
        <span className="opacity-75 font-bold">· {total} Org</span>
      )}
      {roleLabel && (
        <span
          className={`inline-flex items-center gap-0.5 rounded-full px-1 py-0 text-[8.5px] font-black uppercase ${
            isKetua
              ? isDark
                ? "bg-amber-500/20 text-amber-300"
                : "bg-amber-100 text-amber-700"
              : isDark
                ? "bg-white/10 text-slate-300"
                : "bg-white text-slate-600"
          }`}
        >
          {isKetua && <Crown className="w-2 h-2 shrink-0" />}
          {roleLabel}
        </span>
      )}
      {(onClick || showChevron) && (
        <ChevronDown
          className={`w-3 h-3 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isExpanded ? "rotate-180" : ""
          }`}
        />
      )}
    </Tag>
  );
};

/**
 * Ringkasan peran ketua & daftar nama anggota di baris utama tabel "1 Tim = 1 Baris".
 * Ketua tampil menonjol sebagai judul baris; anggota tampil ringkas di bawahnya
 * dengan tombol dropdown untuk melihat & mengelola detail per anggota.
 */
export const TeamMembersSummary = ({
  group,
  isDark = false,
  isExpanded = false,
  showChevron = true,
}) => {
  if (!group?.isTim) return null;

  const { kodeTim, anchor, otherMembers = [], members = [], jumlahAnggotaTim } = group;
  const canExpand = showChevron && members.length > 1;
  const leaderIsFormalKetua = isTeamLeader(anchor);
  const partialCount =
    jumlahAnggotaTim > members.length
      ? `${members.length} dari ${jumlahAnggotaTim} di sini`
      : null;

  return (
    <div className="mt-1 flex flex-col gap-1">
      <div className="flex items-center gap-1.5 flex-wrap">
        <TeamBadge
          item={anchor}
          kodeTim={kodeTim}
          memberCount={jumlahAnggotaTim || members.length}
          isDark={isDark}
          size="xs"
          showChevron={canExpand}
          isExpanded={isExpanded}
        />
        <span
          className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide ${
            leaderIsFormalKetua
              ? isDark
                ? "bg-amber-500/15 text-amber-300"
                : "bg-amber-50 text-amber-700 border border-amber-200/70"
              : isDark
                ? "bg-white/10 text-slate-300"
                : "bg-slate-100 text-slate-600"
          }`}
        >
          {leaderIsFormalKetua && <Crown className="w-2.5 h-2.5 shrink-0" />}
          {getTeamRoleLabel(anchor) || "Anggota"}
        </span>
        {partialCount && (
          <span
            className={`text-[10px] font-semibold ${
              isDark ? "text-amber-300/90" : "text-amber-700"
            }`}
          >
            ({partialCount})
          </span>
        )}
      </div>

      {otherMembers.length > 0 && (
        <div
          className={`flex items-start gap-1 text-[11px] leading-snug ${
            isDark ? "text-slate-400" : "text-slate-600"
          }`}
        >
          <span className="font-semibold shrink-0">Anggota:</span>
          <span className="line-clamp-2 break-words">
            {otherMembers.map((m) => getMemberDisplayName(m)).join(", ")}
          </span>
        </div>
      )}
    </div>
  );
};

/**
 * Kontainer standar untuk baris dropdown detail anggota tim di dalam tabel maupun kartu.
 */
export const TeamExpandedHeader = ({
  kodeTim,
  memberCount,
  isDark = false,
  action = null,
}) => (
  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
    <div className="flex items-center gap-2">
      <Users className={`w-3.5 h-3.5 ${isDark ? "text-sky-400" : "text-[#004F9F]"}`} />
      <p
        className={`text-[10.5px] font-black uppercase tracking-wider ${
          isDark ? "text-sky-400" : "text-[#004F9F]"
        }`}
      >
        Rincian Anggota Tim {kodeTim} ({memberCount} Orang)
      </p>
    </div>
    {action}
  </div>
);

export const TeamRolePill = ({ item, isDark = false }) => {
  if (!item?.kelompok_id) return null;
  const isKetua = isTeamLeader(item);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-black uppercase shrink-0 ${
        isKetua
          ? isDark
            ? "bg-sky-500/20 text-sky-300"
            : "bg-sky-100 text-[#004F9F]"
          : isDark
            ? "bg-white/10 text-slate-300"
            : "bg-slate-100 text-slate-600"
      }`}
    >
      {isKetua && <Crown className="w-2.5 h-2.5 shrink-0" />}
      {getTeamRoleLabel(item)}
    </span>
  );
};


/**
 * Wrapper transisi CSS Grid agar konten dropdown tim membuka dan menutup
 * dengan animasi tinggi & opacity yang halus tanpa terpotong.
 */
export const TeamCollapsiblePanel = ({
  isExpanded = false,
  className = "",
  innerClassName = "",
  children,
}) => (
  <div
    aria-hidden={!isExpanded}
    className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
      isExpanded
        ? "grid-rows-[1fr] opacity-100"
        : "grid-rows-[0fr] opacity-0 pointer-events-none"
    } ${className}`}
  >
    <div className="overflow-hidden min-h-0">
      <div
        className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isExpanded ? "translate-y-0" : "-translate-y-1.5"
        } ${innerClassName}`}
      >
        {children}
      </div>
    </div>
  </div>
);

/**
 * Baris tabel khusus dropdown anggota tim yang selalu ter-mount dan beranimasi halus.
 */
export const TeamCollapsibleRow = ({
  colSpan,
  isExpanded = false,
  isDark = false,
  className = "",
  contentClassName = "px-3 sm:px-6 py-3.5",
  children,
}) => (
  <tr
    className={`${
      isExpanded
        ? isDark
          ? "border-b border-white/5"
          : "border-b border-slate-100"
        : "border-b-0"
    } transition-colors duration-300 ${
      isDark ? "bg-white/[0.015]" : "bg-sky-50/40"
    } ${className}`}
  >
    <td colSpan={colSpan} className="p-0 border-0">
      <TeamCollapsiblePanel isExpanded={isExpanded}>
        <div className={contentClassName}>{children}</div>
      </TeamCollapsiblePanel>
    </td>
  </tr>
);
