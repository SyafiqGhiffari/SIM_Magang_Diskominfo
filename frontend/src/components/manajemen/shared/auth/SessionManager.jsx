import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useIdleTimeout } from "../../../../hooks/useIdleTimeout";
import IdleTimeoutModal from "./IdleTimeoutModal";
import { getToken, clearAuthData } from "../../../../utils/authStorage";
import { sessionExpiredDialog } from "../../../../utils/swal";
import api from "../../../../services/api";

function IdleSessionWatcher() {
  const handleTimeout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // abaikan error network jika offline
    }
    await sessionExpiredDialog({
      title: "Sesi Kedaluwarsa",
      text: "Sesi Anda telah berakhir karena tidak ada aktivitas. Silakan masuk kembali untuk melanjutkan.",
    });
    clearAuthData();
    window.location.href = "/login";
  };

  const handleManualLogout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // abaikan error network
    }
    clearAuthData();
    window.location.href = "/login";
  };

  const { showWarningModal, secondsRemaining, keepAlive } = useIdleTimeout({
    onTimeout: handleTimeout,
    warningSeconds: 120,
  });

  return (
    <IdleTimeoutModal
      show={showWarningModal}
      secondsRemaining={secondsRemaining}
      onKeepAlive={keepAlive}
      onLogout={handleManualLogout}
      maxWarningSeconds={120}
    />
  );
}

export default function SessionManager() {
  const location = useLocation();
  const [activeToken, setActiveToken] = useState(() => getToken());

  useEffect(() => {
    const syncToken = () => setActiveToken(getToken());
    syncToken();

    window.addEventListener("sim_auth_changed", syncToken);
    window.addEventListener("storage", syncToken);
    return () => {
      window.removeEventListener("sim_auth_changed", syncToken);
      window.removeEventListener("storage", syncToken);
    };
  }, [location.pathname]);

  if (!activeToken) return null;

  return <IdleSessionWatcher key={activeToken} />;
}
