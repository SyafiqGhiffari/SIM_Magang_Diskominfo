import { NavLink, Link } from "react-router-dom";
import { useState } from "react";
import { useLanding } from "../../context/landingContext";
import { getToken, getRole, getHomePathByRole } from "../../utils/authStorage";

const Navbar = () => {
  const [open, setOpen] = useState(false);
  const { config } = useLanding();
  const identitas = config.identitas;
  const pendaftaranDibuka = config.pendaftaran?.dibuka;
  const isLoggedIn = Boolean(getToken() && getRole());
  const dashboardPath = getHomePathByRole(getRole());

  // Menu diambil dari pengaturan admin.
  // "path" sudah dikunci server lewat whitelist, jadi tidak mungkin 404.
  const navItems = (config.menu?.navbar || []).map((m) => ({
    label: m.label,
    to: m.path,
  }));

  const linkClass = ({ isActive }) =>
    `text-sm font-semibold tracking-wide transition-all duration-300 relative py-1.5 ${
      isActive
        ? "text-brand-medium border-b-2 border-brand-light"
        : "text-slate-600 hover:text-brand-dark hover:border-b-2 hover:border-slate-300"
    }`;

  return (
    <header className="sticky top-0 z-50 border-b border-slate-100 bg-white/80 backdrop-blur-md transition-shadow duration-300 hover:shadow-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 md:px-8 py-4">
        <NavLink to="/" className="flex items-center gap-3 group">
          <div className="transition-transform duration-300 group-hover:scale-105">
            <img
              src={identitas.logo || "/images/icon-diskominfo.png"}
              alt="Logo Kominfo"
              className="h-9 w-9 object-contain"
            />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-extrabold tracking-tight text-brand-dark leading-none">
              {identitas.nama_situs}
            </span>
            <span className="text-[10px] font-semibold text-slate-500 tracking-wider">
              {identitas.sub_judul_situs}
            </span>
          </div>
        </NavLink>

        <nav className="hidden items-center gap-8 md:flex">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={linkClass}
              end={item.to === "/"}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {isLoggedIn ? (
            <Link
              to={dashboardPath}
              className="rounded-full bg-brand-dark px-6 py-2.5 text-sm font-bold text-white shadow-md shadow-brand-dark/10 transition-all duration-300 hover:bg-[#100b46] hover:shadow-lg hover:shadow-brand-dark/20 hover:-translate-y-0.5 active:translate-y-0"
            >
              Dashboard Saya
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-brand-dark transition-all duration-300 hover:border-brand-dark hover:bg-slate-50"
              >
                Masuk
              </Link>
              {pendaftaranDibuka ? (
                <Link
                  to="/register"
                  className="rounded-full bg-brand-dark px-6 py-2.5 text-sm font-bold text-white shadow-md shadow-brand-dark/10 transition-all duration-300 hover:bg-[#100b46] hover:shadow-lg hover:shadow-brand-dark/20 hover:-translate-y-0.5 active:translate-y-0"
                >
                  Daftar Magang
                </Link>
              ) : (
                <span
                  title={config.pendaftaran?.pesan_ditutup}
                  className="cursor-not-allowed rounded-full bg-slate-200 px-6 py-2.5 text-sm font-bold text-slate-500"
                >
                  Pendaftaran Ditutup
                </span>
              )}
            </>
          )}
        </div>

        <button
          className="md:hidden flex items-center justify-center p-2 rounded-lg hover:bg-slate-50"
          aria-label="Buka menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-6 w-6 text-brand-dark transition-transform duration-300"
          >
            {open ? (
              <path
                d="M6 18L18 6M6 6l12 12"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M4 6h16M4 12h16M4 18h16"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Nav */}
      <div
        className={`md:hidden overflow-hidden transition-all duration-300 ease-in-out border-t border-slate-100 bg-white ${
          open ? "max-h-[400px] opacity-100" : "max-h-0 opacity-0 pointer-events-none"
        }`}
      >
        <nav className="flex flex-col gap-2 px-6 py-4">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `block py-2 text-sm font-semibold tracking-wide transition-colors ${
                  isActive ? "text-brand-medium" : "text-slate-600"
                }`
              }
              end={item.to === "/"}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </NavLink>
          ))}
          <div className="h-px bg-slate-100 my-2" />
          <div className="flex flex-col gap-3 py-2">
            {isLoggedIn ? (
              <Link
                to={dashboardPath}
                onClick={() => setOpen(false)}
                className="w-full rounded-full bg-brand-dark py-2.5 text-center text-sm font-bold text-white shadow-md shadow-brand-dark/10 hover:bg-[#100b46] transition-colors"
              >
                Dashboard Saya
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="w-full rounded-full border border-slate-300 bg-white py-2.5 text-center text-sm font-bold text-brand-dark hover:bg-slate-50 transition-colors"
                >
                  Masuk
                </Link>
                {pendaftaranDibuka ? (
                  <Link
                    to="/register"
                    onClick={() => setOpen(false)}
                    className="w-full rounded-full bg-brand-dark py-2.5 text-center text-sm font-bold text-white shadow-md shadow-brand-dark/10 hover:bg-[#100b46] transition-colors"
                  >
                    Daftar Magang
                  </Link>
                ) : (
                  <span className="w-full rounded-full bg-slate-200 py-2.5 text-center text-sm font-bold text-slate-500">
                    Pendaftaran Ditutup
                  </span>
                )}
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
};

export default Navbar;