const DOC_FIELDS = [
  "file_pas_foto",
  "file_surat_pengantar",
  "file_cv",
  "file_transkrip",
  "file_portofolio",
  "file_proposal_magang",
];

export const COLLECTIVE_DOC_FIELDS = ["file_surat_pengantar", "file_proposal_magang"];

export const getTeamMembersSorted = (pendaftaran) => {
  if (!pendaftaran) return [];
  const members = pendaftaran?.kelompok?.anggota;
  if (Array.isArray(members) && members.length > 0) {
    return [...members].sort((a, b) => (a.urutan_anggota || 0) - (b.urutan_anggota || 0));
  }
  return [pendaftaran];
};

const isSingleRecordDocsApproved = (record) => {
  if (!record) return false;
  const uploadedFields = DOC_FIELDS.filter((f) => Boolean(record[f]));
  if (uploadedFields.length === 0) return false;

  let detail = {};
  if (record.detail_verifikasi) {
    try {
      detail = JSON.parse(record.detail_verifikasi);
    } catch {
      detail = {};
    }
  }

  return uploadedFields.every((f) => detail[f]?.status === "approved");
};

export const isAllTeamDocsApproved = (members) => {
  if (!Array.isArray(members) || members.length === 0) return false;
  return members.every((m) => isSingleRecordDocsApproved(m));
};

// Mengecek apakah SEMUA dokumen yang diunggah peserta (atau seluruh personel jika pendaftaran kelompok)
// sudah berstatus "approved" di detail_verifikasi.
export const isAllDocsApproved = (pendaftaran) => {
  if (!pendaftaran) return false;
  const members = pendaftaran?.kelompok?.anggota;
  if (Array.isArray(members) && members.length > 1) {
    return isAllTeamDocsApproved(members);
  }
  return isSingleRecordDocsApproved(pendaftaran);
};