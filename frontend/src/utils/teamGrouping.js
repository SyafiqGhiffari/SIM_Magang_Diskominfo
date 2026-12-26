// Utilitas pengelompokan dan pencarian data peserta berbasis tim (kelompok_id).
// Dipakai bersama di Portal Admin & Portal Mentor agar tampilan 1 Tim = 1 Baris Utama
// konsisten di seluruh halaman tanpa duplikasi logika.

export const isTeamLeader = (item) => {
  if (!item) return false;
  return item.peran_kelompok === "ketua" || Number(item.urutan_anggota) === 1;
};

export const getTeamRoleLabel = (item, short = false) => {
  if (!item?.kelompok_id) return "";
  if (isTeamLeader(item)) return "Ketua";
  const urut = Number(item.urutan_anggota);
  if (urut > 0) return short ? `A${urut}` : `Anggota ${urut}`;
  return short ? "Anggota" : "Anggota";
};

export const getMemberDisplayName = (item) =>
  item?.nama_lengkap || item?.nama || item?.user_nama || "-";

export const sortTeamMembers = (members = []) => {
  return [...members].sort((a, b) => {
    const aKetua = isTeamLeader(a) ? 0 : 1;
    const bKetua = isTeamLeader(b) ? 0 : 1;
    if (aKetua !== bKetua) return aKetua - bKetua;
    const aUrut = Number(a?.urutan_anggota) || 99;
    const bUrut = Number(b?.urutan_anggota) || 99;
    if (aUrut !== bUrut) return aUrut - bUrut;
    return getMemberDisplayName(a).localeCompare(getMemberDisplayName(b), "id");
  });
};

export const getTeamGroupKey = (item, fallbackIdFn) => {
  if (item?.kelompok_id) {
    return `tim:${item.kelompok_id}`;
  }
  if (typeof fallbackIdFn === "function") {
    return `ind:${fallbackIdFn(item)}`;
  }
  const id =
    item?.akun_peserta_id ??
    item?.peserta_id ??
    item?.pendaftaran_id ??
    item?.id ??
    getMemberDisplayName(item);
  return `ind:${id}`;
};

/**
 * Mengelompokkan daftar item menjadi array grup tim/individu dengan urutan stabil.
 * Setiap grup berbentuk:
 * {
 *   key, isTim, kelompokId, kodeTim, anchor, members, otherMembers,
 *   jumlahAnggotaTim, hasExpandableMembers
 * }
 */
export const groupByTim = (items = [], fallbackIdFn) => {
  const map = new Map();
  const ordered = [];

  for (const item of items || []) {
    if (!item) continue;
    const key = getTeamGroupKey(item, fallbackIdFn);
    if (!map.has(key)) {
      const entry = {
        key,
        kelompokId: item.kelompok_id || null,
        rawMembers: [],
      };
      map.set(key, entry);
      ordered.push(entry);
    }
    map.get(key).rawMembers.push(item);
  }

  return ordered.map((entry) => {
    const members = entry.kelompokId
      ? sortTeamMembers(entry.rawMembers)
      : entry.rawMembers;
    const anchor =
      members.find((m) => isTeamLeader(m)) || members[0];
    const otherMembers = members.filter((m) => m !== anchor);
    const jumlahAnggotaTim = Math.max(
      Number(anchor?.jumlah_anggota_tim) || 0,
      Array.isArray(anchor?.rekan_tim) ? anchor.rekan_tim.length : 0,
      members.length
    );

    return {
      key: entry.key,
      isTim: Boolean(entry.kelompokId),
      kelompokId: entry.kelompokId,
      kodeTim:
        anchor?.kode_tim ||
        anchor?.kelompok?.kode_tim ||
        (entry.kelompokId ? `TIM-${entry.kelompokId}` : ""),
      anchor,
      members,
      otherMembers,
      jumlahAnggotaTim,
      hasExpandableMembers: members.length > 1,
    };
  });
};

const defaultMemberSearchStrings = (m) => [
  m?.nama,
  m?.nama_lengkap,
  m?.user_nama,
  m?.email,
  m?.email_login,
  m?.institusi,
  m?.asal_kampus,
  m?.asal_sekolah,
  m?.bidang,
  m?.posisi_bidang,
  m?.user_bidang,
  m?.mentor_nama,
  m?.nim,
  m?.npm_nim,
  m?.nisn,
  m?.nomor_induk,
  m?.nomor_sertifikat,
  m?.kode_tim,
];

/**
 * Mengembalikan true jika query cocok dengan kode tim atau salah satu anggota di grup.
 */
export const matchTeamSearch = (group, query, extraFieldsFn) => {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return true;
  if (!group) return false;

  if (group.kodeTim && group.kodeTim.toLowerCase().includes(q)) {
    return true;
  }

  const members = group.members || [];
  const memberMatched = members.some((m) => {
    const fields = [
      ...defaultMemberSearchStrings(m),
      ...(typeof extraFieldsFn === "function" ? extraFieldsFn(m) || [] : []),
    ];
    return fields.some(
      (val) => val && String(val).toLowerCase().includes(q)
    );
  });

  if (memberMatched) return true;

  // Fallback: cocokkan juga terhadap metadata rekan_tim bila daftar backend terfilter sebagian
  const peers = group.anchor?.rekan_tim || [];
  return peers.some(
    (peer) => peer?.nama && String(peer.nama).toLowerCase().includes(q)
  );
};

/**
 * Menentukan apakah dropdown detail tim sebaiknya otomatis dibuka karena query
 * pencarian cocok langsung pada anggota selain ketua (anchor).
 */
export const doesSearchExpandMember = (group, query, extraFieldsFn) => {
  const q = String(query || "").trim().toLowerCase();
  if (!q || !group?.otherMembers?.length) return false;

  return group.otherMembers.some((m) => {
    const fields = [
      ...defaultMemberSearchStrings(m),
      ...(typeof extraFieldsFn === "function" ? extraFieldsFn(m) || [] : []),
    ];
    return fields.some(
      (val) => val && String(val).toLowerCase().includes(q)
    );
  });
};

export const flattenTeamRows = (groups = []) => {
  const out = [];
  for (const g of groups || []) {
    if (Array.isArray(g?.members)) {
      out.push(...g.members);
    } else if (g) {
      out.push(g);
    }
  }
  return out;
};
