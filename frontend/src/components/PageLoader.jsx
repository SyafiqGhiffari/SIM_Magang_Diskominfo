import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";

// Kelompokkan berdasarkan segmen rute pertama agar halaman dalam satu portal
// (mis. /admin/*, /mentor/*, /peserta/*, /pendaftaran) tetap memakai skeleton
// internal, sedangkan antar halaman publik dan halaman auth (/login <-> /register)
// selalu menampilkan PageLoader layar penuh.
const getTopSegment = (pathname) => {
  return "/" + (pathname.split("/")[1] || "");
};

const PageLoader = () => {
  const location = useLocation();

  // Loader aktif sejak mount pertama, mengambil alih dari loader awal aplikasi.
  const [loading, setLoading] = useState(true);
  const [visible, setVisible] = useState(true);
  const [prevTopSegment, setPrevTopSegment] = useState(() => getTopSegment(location.pathname));

  const currentTopSegment = getTopSegment(location.pathname);

  if (currentTopSegment !== prevTopSegment) {
    setPrevTopSegment(currentTopSegment);
    setLoading(true);
    setVisible(true);
  }

  useEffect(() => {
    if (!loading) return;

    window.scrollTo(0, 0);

    const fadeOutTimer = setTimeout(() => {
      setVisible(false);
    }, 450);

    const removeTimer = setTimeout(() => {
      setLoading(false);
    }, 750);

    return () => {
      clearTimeout(fadeOutTimer);
      clearTimeout(removeTimer);
    };
  }, [loading, prevTopSegment]);

  if (!loading) return null;

  const loaderContent = (
    <div
      style={{ zIndex: 99999 }}
      className={`fixed inset-0 z-[99999] flex flex-col items-center justify-center bg-[#0B1442]/95 backdrop-blur-md transition-opacity duration-300 ${
        visible ? "opacity-100" : "opacity-0 pointer-events-none"
      }`}
    >
      <div
        className="absolute top-0 left-0 h-1 sm:h-1.5 bg-gradient-to-r from-[#00A5EC] via-[#004F9F] to-[#00A5EC] transition-all duration-500 ease-out"
        style={{
          width: "100%",
          animation: "loading-bar 1.5s infinite linear",
        }}
      />

      <div className="relative flex flex-col items-center">
        <div className="relative h-16 w-16 sm:h-20 sm:w-20">
          <div className="absolute inset-0 flex items-center justify-center">
            <img
              src="/images/icon-diskominfo.png"
              alt="Logo Kominfo"
              className="h-8 w-8 sm:h-10 sm:w-10 animate-pulse"
            />
          </div>
          <div className="absolute inset-0 rounded-full border-4 border-slate-700/30"></div>
          <div className="absolute inset-0 rounded-full border-4 border-[#00A5EC] border-t-transparent animate-spin"></div>
        </div>

        <h3 className="mt-5 sm:mt-6 text-xs sm:text-sm font-extrabold tracking-widest text-white uppercase animate-pulse">
          Memuat Halaman...
        </h3>
        <p className="mt-1 text-[8.5px] sm:text-[10px] text-[#00A5EC]/70 uppercase tracking-widest">
          Diskominfo Ponorogo
        </p>
      </div>

      <style>{`
        @keyframes loading-bar {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(loaderContent, document.body) : loaderContent;
};

export default PageLoader;