// Helper terpusat untuk baca/tulis data auth terpadu.
// Bila pengguna mencentang "Ingat Saya", data disimpan ke localStorage;
// bila tidak, ke sessionStorage agar berakhir saat tab/browser ditutup.
const KEYS = ["auth_token", "auth_role", "auth_user"];
const LEGACY_KEYS = [
  "admin_token",
  "admin_role",
  "admin_user",
  "token_pendaftaran",
  "user_pendaftaran",
];

export const roleHomePath = {
  admin: "/admin",
  mentor: "/mentor",
  peserta: "/peserta",
  pendaftar: "/pendaftaran",
};

export const getHomePathByRole = (role) => roleHomePath[role] || "/login";

export const saveAuthData = ({ token, role, user, rememberMe }) => {
  clearAuthData({ notify: false });

  const storage = rememberMe ? localStorage : sessionStorage;
  storage.setItem("auth_token", token);
  storage.setItem("auth_role", role);
  storage.setItem("auth_user", JSON.stringify(user));

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("sim_auth_changed"));
  }
};

export const getToken = () =>
  localStorage.getItem("auth_token") || sessionStorage.getItem("auth_token");

export const getRole = () =>
  localStorage.getItem("auth_role") || sessionStorage.getItem("auth_role");

export const getUser = () => {
  const raw =
    localStorage.getItem("auth_user") || sessionStorage.getItem("auth_user");
  if (!raw || raw === "undefined") return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const clearAuthData = ({ notify = true } = {}) => {
  [...KEYS, ...LEGACY_KEYS].forEach((k) => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  });
  if (notify && typeof window !== "undefined") {
    window.dispatchEvent(new Event("sim_auth_changed"));
  }
};

// Perbarui sebagian field objek user tersimpan (mis. foto_profil, nama, role,
// status_magang) di storage mana pun tempat sesi sedang hidup.
export const updateAuthUser = (patch) => {
  const storage = localStorage.getItem("auth_user")
    ? localStorage
    : sessionStorage;
  const current = getUser() || {};
  const merged = { ...current, ...patch };
  storage.setItem("auth_user", JSON.stringify(merged));
  if (patch?.role) {
    storage.setItem("auth_role", patch.role);
  }
};

export const getStatusMagang = () => getUser()?.status_magang || "aktif";

export const isMagangSelesai = () => {
  const user = getUser();
  return user?.role === "peserta" && user?.status_magang === "selesai";
};

const REMEMBERED_EMAIL_KEY = "auth_remembered_email";

export const saveRememberedEmail = (email) => {
  localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
};

export const getRememberedEmail = () => {
  return (
    localStorage.getItem(REMEMBERED_EMAIL_KEY) ||
    localStorage.getItem("admin_remembered_email") ||
    ""
  );
};

export const clearRememberedEmail = () => {
  localStorage.removeItem(REMEMBERED_EMAIL_KEY);
  localStorage.removeItem("admin_remembered_email");
};
