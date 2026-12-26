import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { LogOut, Settings, ChevronDown, ChevronRight, X, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { createPortal } from "react-dom";
import { getFileUrl } from "../../../../utils/fileUrl";

// Sidebar ini di-unmount & mount ulang setiap kali berpindah halaman
// (lihat catatan di ManajemenShell.jsx). Karena itu status buka/tutup dropdown
// disimpan di luar komponen, agar tidak ikut ter-reset dan animasinya konsisten.
let dropdownTersimpan = {};

// Posisi scroll daftar menu. Disimpan di luar komponen dengan alasan yang sama:
// sidebar dibuat ulang tiap ganti halaman, sehingga scrollTop-nya selalu reset ke 0
// dan menu yang letaknya di bawah terasa "melompat" ke atas sendiri.
let posisiScrollNav = 0;

// Avatar profil. Dideklarasikan di luar ManajemenSidebar supaya tidak dibuat
// ulang setiap render — komponen yang dibuat saat render akan kehilangan
// state-nya (di sini: status gagal memuat gambar) pada setiap perubahan.
const AvatarProfil = ({ fotoUrl, inisial, nama, size, ring }) => {
  const [gagal, setGagal] = useState(false);

  return (
    <div
      className={`${size} shrink-0 aspect-square rounded-full overflow-hidden flex items-center justify-center shadow ${ring}`}
    >
      {fotoUrl && !gagal ? (
        <img
          src={fotoUrl}
          alt={nama || "Foto profil"}
          onError={() => setGagal(true)}
          className="w-full h-full object-cover object-center rounded-full aspect-square block"
        />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-[#0B1442] to-[#00A5EC] text-white flex items-center justify-center font-black rounded-full">
          {inisial}
        </div>
      )}
    </div>
  );
};

// Lencana hitungan pada butir menu. Sejajar di ujung baris saat sidebar
// terbuka; saat diciutkan, butir menu jadi ikon tanpa label sehingga lencana
// menggantung di sudut adalah bentuk yang lebih tepat.
const LencanaMenu = ({ jumlah, menggantung = false, aktif = false, isDark = false }) => {
  if (!jumlah || jumlah < 1) return null;

  if (menggantung) {
    return (
      <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
        <span className={`relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ${isDark ? "ring-[#161b22]" : "ring-white"}`} />
      </span>
    );
  }

  return (
    <span
      className={`ml-auto flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1.5 text-[9.5px] font-black tabular-nums transition-colors duration-200 ${
        aktif ? "bg-white/20 text-white" : "bg-red-500 text-white"
      }`}
    >
      {jumlah > 99 ? "99+" : jumlah}
    </span>
  );
};

const ManajemenSidebar = ({ navItems, activeKey, handleLogout, roleLabel, profile, homePath, kelolaAkunPath, isDark, isOpen, onClose, collapsed, onToggleCollapse }) => {
  const [avatarOpen, setAvatarOpen] = useState(false);
  const avatarRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const [menuPos, setMenuPos] = useState({ bottom: 0, left: 0, width: null });
  const [flyoutKey, setFlyoutKey] = useState(null);
  const [flyoutPos, setFlyoutPos] = useState({ top: 0, left: 0 });
  const flyoutRef = useRef(null);
  const flyoutBtnRefs = useRef({});
  const navRef = useRef(null);

  const isMobile = window.innerWidth < 768;
  const isSidebarCollapsed = collapsed && !isMobile;

  // useLayoutEffect (bukan useEffect) supaya posisi dikembalikan SEBELUM browser
  // menggambar layar — jadi tidak terlihat berkedip naik lalu turun lagi.
  useLayoutEffect(() => {
    if (navRef.current) navRef.current.scrollTop = posisiScrollNav;
  }, []);

  const simpanPosisiScroll = (e) => {
    posisiScrollNav = e.currentTarget.scrollTop;
  };

  const toggleAvatar = () => {
    const r = triggerRef.current?.getBoundingClientRect();
    if (r) {
      if (isMobile) {
        const lebarDropdown = 190;
        const targetLeft = 120; // Pindahkan lebih ke kanan agar melayang di luar sidebar drawer
        const maxLeft = window.innerWidth - lebarDropdown - 12;
        const leftPos = Math.max(r.left, Math.min(targetLeft, maxLeft));

        setMenuPos({
          bottom: window.innerHeight - r.top + 8,
          left: leftPos,
          width: lebarDropdown
        });
      } else {
        setMenuPos({
          bottom: Math.max(12, window.innerHeight - r.bottom),
          left: r.right + 12,
          width: null
        });
      }
    }
    setAvatarOpen((p) => !p);
  };
  const [dropdownOverride, setDropdownOverrideState] = useState(dropdownTersimpan);
  const dropdownRefs = useRef({});

  // Pembungkus: selain memperbarui state, nilainya juga disimpan ke variabel
  // modul supaya tetap bertahan saat sidebar dibuat ulang antar halaman.
  const setDropdownOverride = (updater) =>
    setDropdownOverrideState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      dropdownTersimpan = next;
      return next;
    });

  useEffect(() => {
    const fn = (e) => {
      const insideTrigger = avatarRef.current?.contains(e.target);
      const insideMenu = menuRef.current?.contains(e.target);
      if (!insideTrigger && !insideMenu) setAvatarOpen(false);

      // Dropdown accordion sengaja TIDAK ditutup saat klik di luar.
      // Menu sidebar harus tetap terbuka selama admin berada di dalam bagian itu,
      // dan hanya tertutup bila tombol induknya diklik langsung.
    };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);

  // Posisi menu dihitung sekali saat dibuka. Bila layar berubah ukuran
  // (rotasi perangkat), menu ditutup daripada menggantung di tempat salah.
  useEffect(() => {
    if (!avatarOpen) return;
    const tutup = () => setAvatarOpen(false);
    window.addEventListener("resize", tutup);
    return () => window.removeEventListener("resize", tutup);
  }, [avatarOpen]);

  useEffect(() => {
    if (!flyoutKey) return;
    const onDocClick = (e) => {
      if (flyoutRef.current?.contains(e.target)) return;
      if (flyoutBtnRefs.current[flyoutKey]?.contains(e.target)) return;
      setFlyoutKey(null);
    };
    const onScrollOrResize = () => setFlyoutKey(null);
    const nav = document.querySelector("aside nav");
    document.addEventListener("mousedown", onDocClick);
    nav?.addEventListener("scroll", onScrollOrResize);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      nav?.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [flyoutKey]);

  // Reset override dropdown saat collapsed berubah — dihitung saat render (bukan di efek),
  // memakai state (bukan ref) untuk melacak nilai sebelumnya, sesuai pola resmi React
  // "Adjusting state when a prop changes".
  const [prevCollapsed, setPrevCollapsed] = useState(collapsed);
  if (prevCollapsed !== collapsed) {
    setPrevCollapsed(collapsed);
    setFlyoutKey(null);
    if (Object.keys(dropdownOverride).length > 0) {
      setDropdownOverride({});
    }
  }

  // Nilai override berbentuk { buka, padaHalaman }. Menyertakan halaman saat
  // tombol ditekan membuat penutupan manual hanya berlaku selama admin masih
  // berada di halaman itu — begitu ia pindah halaman, aturan bawaan berlaku lagi
  // sehingga grup yang sedang dibuka TIDAK ikut tertutup.
  const isDropdownOpen = (item) => {
    const anakAktif = item.children.some((c) => c.key === activeKey);
    const simpan = dropdownOverride[item.key];
    if (!simpan) return anakAktif;
    // penutupan manual kedaluwarsa setelah berpindah halaman
    if (!simpan.buka && simpan.padaHalaman !== activeKey) return anakAktif;
    return simpan.buka;
  };

  const toggleDropdown = (item) => {
    const buka = !isDropdownOpen(item);
    setDropdownOverride((prev) => ({
      ...prev,
      [item.key]: { buka, padaHalaman: activeKey },
    }));
  };

  // Inisial diambil dari nama bila ada, karena lebih bermakna daripada
  // huruf pertama alamat email.
  const initial = (() => {
    const sumber = profile?.nama || profile?.email || "A";
    return sumber
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
  })();

  const fotoPath = profile?.foto_profil || profile?.pendaftaran?.file_pas_foto || profile?.pendaftaran?.foto_profil;
  const fotoUrl = fotoPath ? getFileUrl(fotoPath) : null;

  return (
    <>
      {/* Backdrop — hanya muncul di mobile saat drawer terbuka */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm md:hidden animate-[fadeslide_0.2s_ease-out]"
          onClick={onClose}
        />
      )}

       <aside
        className={`fixed md:static inset-y-0 left-0 z-50 md:z-auto w-56 shrink-0 flex flex-col border-r transition-all duration-300 ease-in-out md:translate-x-0 ${
          collapsed ? "md:w-20" : "md:w-60"
        } ${isOpen ? "translate-x-0" : "-translate-x-full"} ${isDark ? "bg-[#161b22] border-white/10" : "bg-white border-slate-200/80"}`}
      >
        {/* Tombol toggle collapse — selalu mengambang di tepi sidebar, dekat bagian bawah */}
        <button
          onClick={onToggleCollapse}
          title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
          className="hidden md:flex absolute -right-4 bottom-[80px] z-10 h-10 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#0B1442] to-[#00A5EC] text-white shadow-lg transition-all duration-300 cursor-pointer hover:scale-110 hover:shadow-xl active:scale-95"
        >
          {collapsed ? <PanelLeftOpen className="w-4.5 h-4.5" /> : <PanelLeftClose className="w-4.5 h-4.5" />}
        </button>
        {/* LOGO */}
        <div className={`flex items-center justify-between gap-2 px-3 md:px-5 h-12 md:h-17 border-b shrink-0 transition-colors ${isDark ? "border-white/10" : "border-slate-100"} ${collapsed ? "md:justify-center md:px-0" : ""}`}>
          <Link
            to={homePath}
            onClick={onClose}
            className={`flex items-center gap-2 min-w-0 flex-1 rounded-lg transition-colors ${isDark ? "hover:bg-white/5" : "hover:bg-slate-50"} ${collapsed ? "md:flex-none md:justify-center" : ""}`}
          >
            <img src="/images/icon-diskominfo.png" alt="Diskominfo" className="h-8 w-8 md:h-11 md:w-11 object-contain shrink-0" />
            <div className={`leading-snug min-w-0 ${collapsed ? "md:hidden" : ""}`}>
              <p className={`text-[8.5px] md:text-[11px] font-bold uppercase tracking-widest ${isDark ? "text-slate-500" : "text-slate-400"}`}>Portal manajemen</p>
              <h1 className={`text-[10.5px] md:text-[13px] font-black tracking-tight leading-tight truncate ${isDark ? "text-slate-100" : "text-[#0B1442]"}`}>SIM Magang Diskominfo</h1>
            </div>
          </Link>
          <button
            onClick={onClose}
            title="Tutup menu"
            className={`md:hidden group flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all duration-200 cursor-pointer active:scale-90 ${
              isDark
                ? "text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                : "text-slate-500 hover:bg-rose-50 hover:text-rose-600"
            }`}
          >
            <X className="w-4 h-4 transition-transform duration-300 group-hover:rotate-90" />
          </button>
        </div>

        <nav
          ref={navRef}
          onScroll={simpanPosisiScroll}
          className={`flex-1 overflow-y-auto px-2 md:px-4 pt-2 md:pt-3 space-y-0.5 md:space-y-1.5 ${collapsed ? "md:px-3" : ""}`}
        >
          {navItems.map((item, idx) => {
            if (item.type === "section") {
              return (
                <p
                  key={`section-${idx}`}
                  className={`text-[8px] md:text-[10px] font-black uppercase tracking-widest px-2.5 md:px-3 mb-1.5 md:mb-3 ${idx !== 0 ? "mt-2.5 md:mt-3" : ""} ${isDark ? "text-slate-500" : "text-slate-400"} ${collapsed ? "md:hidden" : ""}`}
                >
                  {item.label}
                </p>
              );
            }

            if (item.type === "dropdown") {
              const isOpen = isDropdownOpen(item);
              const isChildActive = item.children.some((c) => c.key === activeKey);
              const totalLencanaAnak = (item.children || []).reduce(
                (a, c) => a + (c.badge || 0),
                0
              );

              return (
                <div key={item.key} className="relative" ref={(el) => { dropdownRefs.current[item.key] = el; }}>
                  <button
                    ref={(el) => { flyoutBtnRefs.current[item.key] = el; }}
                    onClick={(e) => {
                      if (isSidebarCollapsed) {
                        const r = e.currentTarget.getBoundingClientRect();
                        setFlyoutPos({ top: r.top, left: r.right + 12 });
                        setFlyoutKey((prev) => (prev === item.key ? null : item.key));
                      } else {
                        toggleDropdown(item);
                      }
                    }}
                    title={isSidebarCollapsed ? item.label : undefined}
                    className={`flex items-center gap-2.5 w-full px-2.5 py-2.5 rounded-lg md:rounded-xl text-[12px] md:text-[13px] font-bold transition-all text-left cursor-pointer ${
                        isSidebarCollapsed ? "md:justify-center md:px-0" : "md:px-3 md:py-3"
                      } ${
                        isChildActive
                          ? isDark ? "bg-white/5 text-slate-100" : "bg-slate-50 text-[#0B1442]"
                          : isDark
                          ? "text-slate-400 hover:bg-white/5 hover:text-slate-100"
                          : "text-slate-600 hover:bg-slate-50 hover:text-[#0B1442]"
                      }`}
                    >
                      <span className="relative shrink-0">
                        {item.icon}
                        {isSidebarCollapsed && <LencanaMenu jumlah={totalLencanaAnak} menggantung />}
                      </span>
                      <span className={`flex-1 min-w-0 truncate whitespace-nowrap ${isSidebarCollapsed ? "md:hidden" : ""}`}>{item.label}</span>
                      {/* Saat submenu terlipat, angka dinaikkan ke induk agar tetap terlihat */}
                      {!isOpen && !isSidebarCollapsed && <LencanaMenu jumlah={totalLencanaAnak} />}
                      <ChevronDown className={`w-3 h-3 md:w-3.5 md:h-3.5 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""} ${isSidebarCollapsed ? "md:hidden" : ""}`} />
                  </button>

                  {/* Submenu accordion — muncul saat parent "Kelola Pengguna" diklik pada sidebar mode normal (tidak diciutkan) */}
                  {!isSidebarCollapsed && (
                    <div
                      className={`grid transition-[grid-template-rows,opacity,margin] duration-250 ease-out ${
                        isOpen ? "grid-rows-[1fr] opacity-100 mt-0.5" : "grid-rows-[0fr] opacity-0 mt-0"
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="ml-4 space-y-1 border-l-2 border-slate-100 pl-3 py-0.5">
                          {item.children.map((child) => (
                            <Link
                              key={child.key}
                              to={child.to}
                              onClick={onClose}
                              className={`flex items-center gap-2 md:gap-2.5 px-2 md:px-2.5 py-2 md:py-2.5 rounded-lg text-[11.5px] md:text-[12.5px] font-bold whitespace-nowrap transition-colors duration-200 ${
                                activeKey === child.key
                                  ? "bg-gradient-to-r from-[#0B1442] to-[#1E3A8A] text-white shadow-md"
                                  : isDark
                                  ? "text-slate-400 hover:bg-white/5 hover:text-slate-100"
                                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0B1442]"
                              }`}
                            >
                              {child.icon}
                              <span className="min-w-0 flex-1 truncate">{child.label}</span>
                              <LencanaMenu jumlah={child.badge} aktif={activeKey === child.key} />
                            </Link>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Sidebar menciut (collapsed): submenu tampil sebagai flyout di sebelah kanan */}
                  {isSidebarCollapsed && flyoutKey === item.key && createPortal(
                        <div
                          ref={flyoutRef}
                          style={{ position: "fixed", top: `${flyoutPos.top}px`, left: `${flyoutPos.left}px`, zIndex: 2147483647, transformOrigin: "left top" }}
                          className={`hidden md:block w-56 rounded-2xl border overflow-hidden animate-[fadeslide_0.18s_ease-out] ${isDark ? "bg-[#1c2128] border-white/10 shadow-2xl shadow-black/50" : "bg-white border-slate-200 shadow-2xl shadow-slate-300/60"}`}
                        >
                          <p className={`px-4 pt-3 pb-2 text-[10px] font-black uppercase tracking-widest ${isDark ? "text-slate-500" : "text-slate-400"}`}>
                            {item.label}
                          </p>
                          <div className="p-1.5 pt-0">
                            {item.children.map((child) => (
                              <Link
                                key={child.key}
                                to={child.to}
                                onClick={() => { setFlyoutKey(null); onClose?.(); }}
                                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                                  activeKey === child.key
                                    ? "bg-gradient-to-r from-[#0B1442] to-[#1E3A8A] text-white shadow-md"
                                    : isDark
                                    ? "text-slate-300 hover:bg-white/5"
                                    : "text-slate-600 hover:bg-slate-50"
                                }`}
                              >
                                {child.icon}
                                <span className="min-w-0 flex-1 truncate">{child.label}</span>
                                <LencanaMenu jumlah={child.badge} aktif={activeKey === child.key} />
                              </Link>
                            ))}
                          </div>
                        </div>,
                        document.body
                      )}
                </div>
              );
            }

            return (
              <Link
                key={item.key}
                to={item.to}
                onClick={onClose}
                title={isSidebarCollapsed ? item.label : undefined}
                className={`flex items-center gap-2.5 md:gap-3 min-w-0 flex-1 px-2.5 py-2.5 rounded-lg md:rounded-xl text-[12px] md:text-[13px] font-bold transition-all text-left ${
                    isSidebarCollapsed ? "md:justify-center md:px-0" : "md:px-3 md:py-3"
                  } ${
                    activeKey === item.key
                      ? "bg-gradient-to-r from-[#0B1442] to-[#1E3A8A] text-white shadow-md"
                      : isDark
                      ? "text-slate-400 hover:bg-white/5 hover:text-slate-100"
                      : "text-slate-600 hover:bg-slate-50 hover:text-[#0B1442]"
                  }`}
                >
                  <span className="relative shrink-0">
                    {item.icon}
                    {isSidebarCollapsed && <LencanaMenu jumlah={item.badge} menggantung />}
                  </span>
                  <span className={`min-w-0 truncate whitespace-nowrap ${isSidebarCollapsed ? "md:hidden" : ""}`}>{item.label}</span>
                  {!isSidebarCollapsed && <LencanaMenu jumlah={item.badge} aktif={activeKey === item.key} />}
              </Link>
            );
          })}
        </nav>

        {/* Avatar & Profile */}
        <div className={`flex items-center px-3 md:px-5 h-12 md:h-17 border-t shrink-0 transition-colors ${isDark ? "border-white/10" : "border-slate-100"} ${collapsed ? "md:justify-center md:px-0" : ""}`}>
          <div className="relative w-full" ref={avatarRef}>
            <button
              ref={triggerRef}
              onClick={toggleAvatar}
              title={collapsed ? profile?.nama || profile?.email : undefined}
              className={`w-full flex items-center gap-2 md:gap-2.5 rounded-lg md:rounded-xl px-1.5 py-1 md:px-2 md:py-1.5 transition-all cursor-pointer ${isDark ? "hover:bg-white/5" : "hover:bg-slate-50"} ${collapsed ? "md:justify-center md:px-0" : ""}`}
            >
              <AvatarProfil
                fotoUrl={fotoUrl}
                inisial={initial}
                nama={profile?.nama}
                size="h-8 w-8 md:h-9 md:w-9 text-[10px] md:text-[11px]"
                ring={isDark ? "ring-2 ring-white/10" : "ring-2 ring-slate-200"}
              />
              <div className={`flex-1 text-left min-w-0 ${collapsed ? "md:hidden" : ""}`}>
                <p className={`text-[11px] md:text-xs font-extrabold truncate ${isDark ? "text-slate-100" : "text-[#0B1442]"}`}>{profile?.nama || profile?.email || "Memuat..."}</p>
                <p className={`text-[8px] md:text-[9px] truncate capitalize ${isDark ? "text-slate-500" : "text-slate-400"}`}>{profile?.jabatan || roleLabel}</p>
              </div>
              <ChevronDown className={`w-2.5 h-2.5 md:w-3 md:h-3 shrink-0 transition-transform ${isDark ? "text-slate-500" : "text-slate-400"} ${avatarOpen ? "rotate-180" : ""} ${collapsed ? "md:hidden" : ""}`} />
            </button>

            {avatarOpen && createPortal(
              <div
                ref={menuRef}
                style={{
                  position: "fixed",
                  bottom: `${menuPos.bottom}px`,
                  left: `${menuPos.left}px`,
                  width: menuPos.width ? `${menuPos.width}px` : undefined,
                  zIndex: 2147483647,
                  transformOrigin: "left bottom",
                }}
                className={`${menuPos.width ? "" : "w-56"} max-w-[calc(100vw-1.5rem)] rounded-xl md:rounded-2xl border overflow-hidden animate-[avatarMenuPop_0.22s_cubic-bezier(0.34,1.56,0.64,1)] ${isDark ? "bg-[#1c2128] border-white/10 shadow-2xl shadow-black/50" : "bg-white border-slate-200 shadow-2xl shadow-slate-300/60"}`}
              >
                <style>{`@keyframes avatarMenuPop{0%{opacity:0;transform:translateY(10px) scale(0.94)}100%{opacity:1;transform:translateY(0) scale(1)}}`}</style>

                {/* Header */}
                <div className="relative px-3 md:px-3.5 py-2.5 md:py-3 bg-gradient-to-br from-[#0B1442] via-[#1E3A8A] to-[#00A5EC] overflow-hidden">
                  <div className="pointer-events-none absolute -top-5 -right-5 h-16 w-16 rounded-full bg-white/10 blur-xl" />
                  <div className="pointer-events-none absolute -bottom-6 -left-3 h-14 w-14 rounded-full bg-[#00A5EC]/40 blur-xl" />
                  <div className="relative flex items-center gap-2 md:gap-2.5">
                    <div className="relative shrink-0">
                      <AvatarProfil
                        fotoUrl={fotoUrl}
                        inisial={initial}
                        nama={profile?.nama}
                        size="h-8 w-8 md:h-10 md:w-10 text-[10px] md:text-[12px]"
                        ring="ring-2 ring-white/30"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] md:text-[12px] font-bold text-white truncate">{profile?.nama || profile?.email}</p>
                      <span className="mt-0.5 inline-flex items-center rounded-full bg-white/15 px-1 md:px-1.5 py-0.5 text-[7px] md:text-[8px] font-bold uppercase tracking-wider text-white/90 backdrop-blur-sm capitalize">
                        {roleLabel || profile?.role}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Menu items */}
                <div className="p-1 md:p-1.5">
                  <Link
                    to={kelolaAkunPath}
                    onClick={() => { setAvatarOpen(false); onClose?.(); }}
                    className={`group flex items-center gap-2 md:gap-2.5 px-2 md:px-2.5 py-1.5 md:py-2 rounded-lg md:rounded-xl text-[11px] md:text-xs font-bold transition-all cursor-pointer ${isDark ? "text-slate-200 hover:bg-white/5" : "text-slate-700 hover:bg-slate-50"}`}
                  >
                    <span className={`flex h-6.5 w-6.5 md:h-7 md:w-7 items-center justify-center rounded-lg transition-all ${isDark ? "bg-white/5 text-slate-300 group-hover:bg-[#00A5EC]/20 group-hover:text-[#00A5EC]" : "bg-slate-100 text-slate-500 group-hover:bg-[#004F9F]/10 group-hover:text-[#004F9F]"}`}>
                      <Settings className="w-3 h-3 md:w-3.5 md:h-3.5 transition-transform duration-300 group-hover:scale-110" />
                    </span>
                    <span className="flex-1">Kelola Akun</span>
                    <ChevronRight className="w-3 h-3 md:w-3.5 md:h-3.5 opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0" />
                  </Link>

                  <div className={`my-1 border-t ${isDark ? "border-white/10" : "border-slate-100"}`} />

                  <button
                    type="button"
                    onClick={() => {
                      setAvatarOpen(false);
                      onClose?.();
                      handleLogout();
                    }}
                    className="group flex w-full items-center gap-2 md:gap-2.5 px-2 md:px-2.5 py-1.5 md:py-2 rounded-lg md:rounded-xl text-[11px] md:text-xs font-bold text-red-500 transition-all cursor-pointer hover:bg-red-500/10"
                  >
                    <span className="flex h-6.5 w-6.5 md:h-7 md:w-7 items-center justify-center rounded-lg bg-red-500/10 text-red-500 transition-all group-hover:bg-red-500 group-hover:text-white">
                      <LogOut className="w-3 h-3 md:w-3.5 md:h-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
                    </span>
                    <span className="flex-1 text-left">Keluar / Logout</span>
                    <ChevronRight className="w-3 h-3 md:w-3.5 md:h-3.5 opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0" />
                  </button>
                </div>
              </div>,
              document.body
            )}
      </div>
    </div>
  </aside>
    </>
  );
};

export default ManajemenSidebar;