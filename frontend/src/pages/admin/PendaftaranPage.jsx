import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AdminLayout from "../../layouts/AdminLayout";
import PendaftaranStats from "../../components/manajemen/admin/pendaftaran/PendaftaranStats";
import SortDropdown from "../../components/manajemen/admin/pendaftaran/SortDropdown";
import FilterModal from "../../components/manajemen/admin/pendaftaran/FilterModal";
import PendaftaranTable from "../../components/manajemen/admin/pendaftaran/PendaftaranTable";
import Pagination from "../../components/manajemen/admin/pendaftaran/Pagination";
import DetailModal from "../../components/manajemen/admin/pendaftaran/DetailModal";
import ReviewModal from "../../components/manajemen/admin/pendaftaran/ReviewModal";
import { getAllPendaftaran, getAllBidang, createAkunPeserta } from "../../services/adminService";
import { getAllSuratPenerimaan } from "../../services/suratPenerimaanService";
import SuratPenerimaanModal from "../../components/manajemen/admin/surat/SuratPenerimaanModal";
import { exportPendaftaranToExcel } from "../../utils/exportExcel";
import { exportPendaftaranToCsv } from "../../utils/exportCsv";
import { exportPendaftaranToPdf } from "../../utils/exportPdf";
import ExportDropdown from "../../components/manajemen/admin/pendaftaran/ExportDropdown";
import { toastError, toastSuccess, confirmDialog } from "../../utils/swal";
import { useManajemenTheme } from "../../context/useManajemenTheme";
import { ClipboardList, Filter as FilterIcon, Search, X } from "lucide-react";

const PendaftaranPage = () => {
  const { isDark } = useManajemenTheme();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const statusParam = searchParams.get("status");

  const [list, setList] = useState([]);
  const [bidangOptions, setBidangOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tableSearch, setTableSearch] = useState("");
  const [page, setPage] = useState(0);
  const [perPage, setPerPage] = useState(10);
  const [selectedVerifikasi, setSelectedVerifikasi] = useState(null);
  const [selectedReview, setSelectedReview] = useState(null);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [sortBy, setSortBy] = useState("terbaru");
  const [columnSort, setColumnSort] = useState({ key: null, direction: null });
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  // Peta pendaftaran_id → data surat penerimaan, untuk menandai baris mana yang
  // suratnya sudah terbit.
  const [suratMap, setSuratMap] = useState({});
  const [selectedSurat, setSelectedSurat] = useState(null);

  const [statusList, setStatusList] = useState(statusParam ? (statusParam === "semua" ? [] : [statusParam]) : ["menunggu"]);
  const [bidang, setBidang] = useState("");
  const [kategori, setKategori] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [appliedStatusList, setAppliedStatusList] = useState(statusParam ? (statusParam === "semua" ? [] : [statusParam]) : ["menunggu"]);
  const [appliedBidang, setAppliedBidang] = useState("");
  const [appliedKategori, setAppliedKategori] = useState("");
  const [appliedDateFrom, setAppliedDateFrom] = useState("");
  const [appliedDateTo, setAppliedDateTo] = useState("");

  const [prevStatusParam, setPrevStatusParam] = useState(statusParam);
  if (statusParam !== prevStatusParam) {
    setPrevStatusParam(statusParam);
    const listBaru = statusParam ? (statusParam === "semua" ? [] : [statusParam]) : ["menunggu"];
    setStatusList(listBaru);
    setAppliedStatusList(listBaru);
    setPage(0);
  }

  const toggleStatus = (key) => {
    setStatusList((prev) =>
      prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key]
    );
  };

  const handleBuatAkun = async (p) => {
    const result = await confirmDialog({
      title: `Aktifkan akun untuk ${p.nama_lengkap}?`,
      text: `Sistem akan mengaktifkan akun portal magang menggunakan email ${p.email} dan kata sandi pendaftaran peserta.`,
      confirmText: "Ya, Aktifkan Akun",
      icon: "question",
    });
    if (!result.isConfirmed) return;

    try {
      await createAkunPeserta(p.id);
      toastSuccess("Akun peserta berhasil diaktifkan");
      fetchData();

      const lanjutkan = await confirmDialog({
        title: "Tentukan mentor pembimbing sekarang?",
        text: `Peserta "${p.nama_lengkap}" belum memiliki mentor pembimbing. Anda bisa mengaturnya sekarang atau nanti lewat menu Kelola Peserta.`,
        confirmText: "Ya, Atur Sekarang",
        cancelText: "Nanti Saja",
        icon: "question",
      });
      if (lanjutkan.isConfirmed) {
        navigate("/admin/peserta");
      }
    } catch (err) {
      toastError(err.response?.data?.message || "Gagal membuat akun peserta.");
    }
  };

  const handleTerimaSuccess = async (updatedPendaftar) => {
    fetchData();

    const teamMembers = updatedPendaftar?.kelompok?.anggota;
    const isTim = Array.isArray(teamMembers) && teamMembers.length > 1;
    const ketuaOrTarget = isTim
      ? teamMembers.find((m) => m.peran_kelompok === "ketua" || m.urutan_anggota === 1) || updatedPendaftar
      : updatedPendaftar;

    const lanjutkan = await confirmDialog({
      title: isTim ? `Pendaftaran Tim (${teamMembers.length} Orang) Diterima!` : "Pendaftaran Berhasil Diterima!",
      text: isTim
        ? `Seluruh personel tim resmi diterima di bidang ${updatedPendaftar.posisi_bidang || "-"} dan akun masing-masing anggota telah aktif via email. Terbitkan Surat Penerimaan untuk Ketua Tim (${ketuaOrTarget.nama_lengkap}) sekarang?`
        : `Peserta "${updatedPendaftar.nama_lengkap}" telah resmi diterima di bidang ${updatedPendaftar.posisi_bidang || "-"}. Apakah Anda ingin langsung menerbitkan Surat Penerimaan sekarang?`,
      confirmText: "Ya, Terbitkan Surat",
      cancelText: "Nanti Saja",
      icon: "question",
    });

    if (lanjutkan.isConfirmed) {
      setSelectedSurat(ketuaOrTarget);
    }
  };

  const fetchData = async () => {
    try {
      const [pRes, bRes, sRes] = await Promise.all([
        getAllPendaftaran(),
        getAllBidang().catch(() => null),
        getAllSuratPenerimaan().catch(() => null),
      ]);
      setList(pRes.data.data || []);

      // Bentuk peta surat; nama field dibaca fleksibel agar tetap jalan
      // baik saat backend mengirim daftar surat maupun daftar pendaftar+surat.
      const peta = {};
      (sRes?.data?.data || []).forEach((item) => {
        const srt = item.surat || (item.nomor_surat ? item : null);
        const pid = item.pendaftaran_id ?? item.pendaftaran_magang_id ?? srt?.pendaftaran_magang_id;
        if (pid && srt) peta[pid] = srt;
      });
      setSuratMap(peta);

      const bidangFromDB = bRes ? (bRes.data.data || []).map((b) => b.nama) : [];
      const bidangFromData = [...new Set((pRes.data.data || []).map((p) => p.posisi_bidang).filter(Boolean))];
      setBidangOptions([...new Set([...bidangFromDB, ...bidangFromData])]);
    } catch (err) {
      toastError(err.response?.data?.message || "Gagal memuat data pendaftaran.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchData();
    }, 0);
    return () => clearTimeout(timeoutId);
  }, []);

  const counts = {
    menunggu: list.filter((p) => p.status_pendaftaran === "menunggu").length,
    revisi: list.filter((p) => p.status_pendaftaran === "revisi").length,
    diterima: list.filter((p) => p.status_pendaftaran === "diterima").length,
    ditolak: list.filter((p) => p.status_pendaftaran === "ditolak").length,
  };

  const verifiedList = list.filter((p) => p.status_pendaftaran === "diterima" || p.status_pendaftaran === "ditolak");
  const avgDays = verifiedList.length
    ? (
        verifiedList.reduce((sum, p) => {
          const diff = (new Date(p.updated_at) - new Date(p.created_at)) / (1000 * 60 * 60 * 24);
          return sum + Math.max(diff, 0);
        }, 0) / verifiedList.length
      ).toFixed(1)
    : "0";

  // Kelompokkan entri pendaftar yang berbagi `kelompok_id` ke dalam satu pengajuan tim
  // agar tabel verifikasi tidak terpecah menjadi baris-baris terpisah per anggota.
  const groupedList = (() => {
    const teamMap = new Map();
    const output = [];

    list.forEach((item) => {
      if (!item.kelompok_id) {
        output.push({ ...item, _isKelompok: false, _teamMembers: [item] });
        return;
      }
      if (!teamMap.has(item.kelompok_id)) {
        const entry = { kelompokId: item.kelompok_id, members: [] };
        teamMap.set(item.kelompok_id, entry);
        output.push({ _teamRef: entry });
      }
      teamMap.get(item.kelompok_id).members.push(item);
    });

    return output.map((node) => {
      if (!node._teamRef) return node;
      const members = [...node._teamRef.members].sort(
        (a, b) => (a.urutan_anggota || 0) - (b.urutan_anggota || 0)
      );
      const anchor =
        members.find((m) => m.peran_kelompok === "ketua" || m.urutan_anggota === 1) ||
        members[0];
      return {
        ...anchor,
        kelompok: anchor.kelompok ? { ...anchor.kelompok, anggota: members } : { id: anchor.kelompok_id, anggota: members },
        _isKelompok: members.length > 1,
        _teamMembers: members,
        _kodeTim: anchor.kelompok?.kode_tim || `TIM-${anchor.kelompok_id}`,
      };
    });
  })();

  const filtered = groupedList
    .filter((p) => (appliedStatusList.length === 0 ? true : appliedStatusList.includes(p.status_pendaftaran)))
    .filter((p) => (appliedBidang ? p.posisi_bidang === appliedBidang : true))
    .filter((p) => (appliedKategori ? p.kategori_pendaftar === appliedKategori : true))
    .filter((p) => {
      if (!appliedDateFrom && !appliedDateTo) return true;
      const created = new Date(p.created_at);
      if (appliedDateFrom && created < new Date(appliedDateFrom)) return false;
      if (appliedDateTo && created > new Date(appliedDateTo + "T23:59:59")) return false;
      return true;
    })
    .filter((p) => {
      const match = (query) => {
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        if (p._kodeTim?.toLowerCase().includes(q)) return true;
        return (p._teamMembers || [p]).some(
          (m) =>
            m.nama_lengkap?.toLowerCase().includes(q) ||
            m.email?.toLowerCase().includes(q) ||
            m.posisi_bidang?.toLowerCase().includes(q)
        );
      };
      return match(search) && match(tableSearch);
    });

  const getSortValue = (p, key) => {
    if (key === "institusi") return (p.kategori_pendaftar === "mahasiswa" ? p.asal_kampus : p.asal_sekolah) || "";
    if (key === "created_at") return new Date(p.created_at).getTime();
    return (p[key] || "").toString().toLowerCase();
  };

  const sorted = [...filtered].sort((a, b) => {
    // Prioritas 1: sort per kolom tabel (kalau ada kolom yang sedang aktif di-klik)
    if (columnSort.key) {
      const valA = getSortValue(a, columnSort.key);
      const valB = getSortValue(b, columnSort.key);
      let result;
      if (typeof valA === "number" && typeof valB === "number") {
        result = valA - valB;
      } else {
        result = String(valA).localeCompare(String(valB));
      }
      return columnSort.direction === "asc" ? result : -result;
    }

    // Prioritas 2: sort dari dropdown "Urutkan"
    if (sortBy === "terbaru") return new Date(b.created_at) - new Date(a.created_at);
    if (sortBy === "terlama") return new Date(a.created_at) - new Date(b.created_at);
    if (sortBy === "nama_az") return (a.nama_lengkap || "").localeCompare(b.nama_lengkap || "");
    if (sortBy === "nama_za") return (b.nama_lengkap || "").localeCompare(a.nama_lengkap || "");
    return 0;
  });

  const pageItems = sorted.slice(page * perPage, page * perPage + perPage);

  const handleApplyFilters = () => {
    setAppliedStatusList(statusList);
    setAppliedBidang(bidang);
    setAppliedKategori(kategori);
    setAppliedDateFrom(dateFrom);
    setAppliedDateTo(dateTo);
    setPage(0);
  };

  const handleResetFilters = () => {
    setStatusList([]);
    setBidang("");
    setKategori("");
    setDateFrom("");
    setDateTo("");
    setAppliedStatusList([]);
    setAppliedBidang("");
    setAppliedKategori("");
    setAppliedDateFrom("");
    setAppliedDateTo("");
    setSortBy("terbaru");
    setPage(0);
  };

  const handleExport = (format) => {
    const exportRows = sorted.flatMap((item) => item._teamMembers || [item]);
    if (exportRows.length === 0) {
      toastError("Tidak ada data untuk diekspor pada filter saat ini.");
      return;
    }
    const label = appliedStatusList.length === 1 ? appliedStatusList[0] : "semua-status";
    const fileName = `pendaftaran-${label}`;

    if (format === "excel") {
      exportPendaftaranToExcel(exportRows, fileName);
      toastSuccess("Data berhasil diekspor ke Excel");
    } else if (format === "csv") {
      exportPendaftaranToCsv(exportRows, fileName);
      toastSuccess("Data berhasil diekspor ke CSV");
    } else if (format === "pdf") {
      exportPendaftaranToPdf(exportRows, fileName);
      toastSuccess("Data berhasil diekspor ke PDF");
    }
  };

  const activeFilterCountDesktop =
    appliedStatusList.length +
    (appliedBidang ? 1 : 0) +
    (appliedKategori ? 1 : 0) +
    (appliedDateFrom ? 1 : 0) +
    (appliedDateTo ? 1 : 0);

  const activeFilterCountMobile =
    activeFilterCountDesktop + (sortBy ? 1 : 0);

  return (
    <AdminLayout searchValue={search} onSearchChange={(v) => { setSearch(v); setPage(0); }}>
      <div className="space-y-6 animate-[fadeslide_0.35s_ease-out]">
        {/* Judul halaman (hero) */}
        <div>
          <h2 className={`text-lg sm:text-2xl font-black tracking-tight ${isDark ? "text-slate-100" : "text-[#0B1442]"}`}>
            Kelola Pendaftaran Magang
          </h2>
          <p className={`mt-1.5 text-[11px] sm:text-xs max-w-3xl leading-relaxed ${isDark ? "text-slate-400" : "text-slate-500"}`}>
            <span className="inline sm:hidden">
              Pantau pengajuan magang, tinjau berkas, dan tentukan status.
            </span>
            <span className="hidden sm:inline">
              Pantau setiap pengajuan magang yang masuk, tinjau kelengkapan berkas, lalu putuskan status penerimaan peserta dalam satu tempat.
            </span>
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24 text-slate-400 text-sm gap-2.5">
            <div className="h-4 w-4 rounded-full border-2 border-[#004F9F] border-t-transparent animate-spin" />
            Memuat data pendaftaran...
          </div>
        ) : (
          <>
            <PendaftaranStats
              total={list.length}
              diterima={counts.diterima}
              ditolak={counts.ditolak}
              avgDays={avgDays}
              isDark={isDark}
            />

            <div className={`rounded-2xl border shadow-sm overflow-hidden ${isDark ? "border-white/10 bg-[#161b22]" : "border-slate-200/80 bg-white"}`}>              {/* Header card */}
              <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4 px-4 sm:px-6 pt-4 sm:pt-6 pb-3.5 sm:pb-5">
                <div className="flex items-start gap-2.5 sm:gap-3">
                  <span className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#0B1442] to-[#00A5EC] text-white shadow-md">
                    <ClipboardList className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
                  </span>
                  <div>
                    <h3 className={`text-sm sm:text-base font-black text-left ${isDark ? "text-slate-100" : "text-[#0B1442]"}`}>
                      <span className="inline sm:hidden">Daftar Pendaftaran</span>
                      <span className="hidden sm:inline">Daftar Pendaftaran Peserta</span>
                    </h3>
                    <p className="mt-0.5 text-[10.5px] sm:text-xs text-slate-400 max-w-xl leading-relaxed text-left">
                      <span className="inline sm:hidden">Menyaring data pendaftaran.</span>
                      <span className="hidden sm:inline">Gunakan tombol filter untuk menyaring data berdasarkan status, bidang, dan tanggal.</span>
                    </p>
                  </div>
                </div>
                <div>
                  <ExportDropdown onExport={handleExport} isDark={isDark} />
                </div>
              </div>

              {/* Baris kedua: Actions / Controls */}
              <div className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 sm:px-6 pb-3.5 sm:pb-5 border-b ${isDark ? "border-white/5" : "border-slate-100"}`}>
                
                {/* Desktop: Row containing SortDropdown + Filter button */}
                <div className="hidden sm:flex items-center gap-2 sm:gap-2.5">
                  <SortDropdown sortBy={sortBy} setSortBy={setSortBy} isDark={isDark} />

                  <button
                    onClick={() => setShowFilterModal(true)}
                    className={`group inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-lg sm:rounded-xl border px-3 sm:px-4 py-2 sm:py-2.5 text-[11px] sm:text-xs font-bold shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95 cursor-pointer shrink-0 ${
                      isDark
                        ? "border-white/10 bg-white/5 text-slate-300 hover:border-white/20 hover:bg-white/10"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <FilterIcon className="w-3 sm:w-3.5 h-3 sm:h-3.5 transition-transform duration-300 group-hover:scale-110" />
                    Filter
                    {activeFilterCountDesktop > 0 && (
                      <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#004F9F] text-white px-1 text-[8px] sm:text-[9.5px] font-black">
                        {activeFilterCountDesktop}
                      </span>
                    )}
                  </button>
                </div>

                {/* Mobile: Row 2 containing Filter and Search side-by-side */}
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {/* Mobile Only: Filter Button next to search */}
                  <div className="block sm:hidden shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowFilterModal(true)}
                      className={`group inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold shadow-sm transition-all duration-200 active:scale-95 cursor-pointer ${
                        isDark
                          ? "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <FilterIcon className="w-3 h-3 transition-transform duration-300 group-hover:scale-110" />
                      Filter
                      {activeFilterCountMobile > 0 && (
                        <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#004F9F] text-white px-1 text-[8.5px] font-black">
                          {activeFilterCountMobile}
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Search Input */}
                  <div className={`group relative flex-1 sm:w-64 shrink-0 transition-transform duration-200 ${isSearchFocused ? "scale-[1.01]" : ""}`}>
                    <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-3 sm:w-3.5 h-3 sm:h-3.5 transition-all duration-200 ${isSearchFocused ? (isDark ? "text-[#00A5EC] scale-110" : "text-[#004F9F] scale-110") : "text-slate-400"}`} />
                    <input
                      type="text"
                      value={tableSearch}
                      onChange={(e) => { setTableSearch(e.target.value); setPage(0); }}
                      onFocus={() => setIsSearchFocused(true)}
                      onBlur={() => setIsSearchFocused(false)}
                      placeholder="Cari sesuatu..."
                      className={`w-full rounded-lg sm:rounded-xl border pl-8 sm:pl-9 pr-8 sm:pr-9 py-2 sm:py-2.5 text-[11px] sm:text-xs font-medium outline-none transition-all duration-200 ${
                        isDark
                          ? isSearchFocused
                            ? "border-[#00A5EC] bg-white/[0.07] text-slate-100 shadow-md ring-4 ring-[#00A5EC]/20"
                            : "border-white/10 bg-white/5 text-slate-100 placeholder-slate-500 hover:border-white/20"
                          : isSearchFocused
                            ? "border-[#004F9F] bg-white shadow-md ring-4 ring-[#00A5EC]/15 text-slate-700"
                            : "border-slate-200 bg-slate-50/50 text-slate-700 placeholder-slate-300 hover:border-slate-300 hover:bg-white"
                      }`}
                    />
                    {tableSearch && (
                      <button
                        type="button"
                        onClick={() => { setTableSearch(""); setPage(0); }}
                        className={`absolute right-3 top-1/2 -translate-y-1/2 transition-colors cursor-pointer animate-[fadeslide_0.15s_ease-out] ${
                          isDark ? "text-slate-500 hover:text-slate-300" : "text-slate-400 hover:text-slate-600"
                        }`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <span
                      className={`pointer-events-none absolute -bottom-0.5 left-1/2 h-0.5 rounded-full bg-gradient-to-r from-[#0B1442] to-[#00A5EC] transition-all duration-300 ease-out ${
                        isSearchFocused ? "w-[calc(100%-12px)] -translate-x-1/2" : "w-0 -translate-x-1/2"
                      }`}
                    />
                  </div>
                </div>
              </div>

              <PendaftaranTable
                data={pageItems}
                onReview={setSelectedReview}
                onBuatAkun={handleBuatAkun}
                onSurat={setSelectedSurat}
                suratMap={suratMap}
                columnSort={columnSort}
                setColumnSort={setColumnSort}
                isDark={isDark}
              />

              <Pagination
                totalItems={sorted.length}
                page={page}
                setPage={setPage}
                perPage={perPage}
                setPerPage={setPerPage}
                isDark={isDark}
              />
            </div>
          </>
        )}
      </div>
      {selectedVerifikasi && (
        <DetailModal
          pendaftaran={selectedVerifikasi}
          onClose={() => setSelectedVerifikasi(null)}
          onUpdated={fetchData}
          onTerimaSuccess={handleTerimaSuccess}
          onReview={(p) => {
            setSelectedVerifikasi(null);
            setSelectedReview(p);
          }}
          isDark={isDark}
        />
      )}

      {selectedReview && (
        <ReviewModal
          pendaftaran={selectedReview}
          onClose={() => setSelectedReview(null)}
          onUpdated={fetchData}
          onVerifikasi={(p, targetTab = null) => {
            setSelectedReview(null);
            setSelectedVerifikasi(targetTab ? { ...p, _initialTab: targetTab } : p);
          }}
          isDark={isDark}
        />
      )}

      {selectedSurat && (
        <SuratPenerimaanModal
          pendaftaran={selectedSurat}
          surat={suratMap[selectedSurat.id] || null}
          onClose={() => setSelectedSurat(null)}
          onSaved={fetchData}
          isDark={isDark}
        />
      )}

      {showFilterModal && (
        <FilterModal
          statusList={statusList}
          toggleStatus={toggleStatus}
          bidangList={bidangOptions}
          bidang={bidang}
          setBidang={setBidang}
          kategori={kategori}
          setKategori={setKategori}
          dateFrom={dateFrom}
          setDateFrom={setDateFrom}
          dateTo={dateTo}
          setDateTo={setDateTo}
          onApply={handleApplyFilters}
          onReset={handleResetFilters}
          onClose={() => setShowFilterModal(false)}
          isDark={isDark}
          sortBy={sortBy}
          setSortBy={setSortBy}
        />
      )}
    </AdminLayout>
  );
};

export default PendaftaranPage;