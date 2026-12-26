import api from "./api";

// Autentikasi terpadu (Admin, Mentor, Peserta, Pendaftar)
export const loginAdmin = (email, password) =>
  api.post("/auth/login", { email, password });

export const registerPendaftar = async (data) => {
  const response = await api.post("/auth/register", data);
  return response.data;
};

export const logoutAdmin = () => api.post("/auth/logout");

export const getProfile = () => api.get("/auth/profile");

export const gantiPasswordAdmin = (data) =>
  api.put("/auth/ganti-password", data);

// Profil lengkap akun yang sedang login (nama, foto_profil, role, status_magang, dll.)
export const getMe = () => api.get("/auth/me");

export const uploadFotoAdmin = (formData) =>
  api.post("/auth/upload-foto", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const hapusFotoAdmin = () => api.delete("/auth/hapus-foto");

export const updateProfilAdmin = (data) => api.put("/auth/me", data);

export const requestGantiEmailManajemen = (data) =>
  api.post("/auth/request-ganti-email", data);

export const verifikasiGantiEmailManajemen = (data) =>
  api.post("/auth/verifikasi-ganti-email", data);

// Riwayat login akun
export const getRiwayatLoginPeserta = () => api.get("/auth/riwayat-login");

// Lupa & reset password terpadu
export const requestForgotPassword = (email) =>
  api.post("/auth/forgot-password", { email });

export const resetPassword = (data) => api.post("/auth/reset-password", data);
