package emailtemplates

import (
	"fmt"
	"html"
	"os"
	"strings"
	"time"
)

// AnggotaTimEmailItem merepresentasikan ringkasan satu anggota tim untuk email ketua (TANPA password).
type AnggotaTimEmailItem struct {
	Urutan int
	Peran  string // "Ketua Tim" | "Anggota"
	Nama   string
	Email  string
}

func getLoginURL() string {
	url := strings.TrimSpace(os.Getenv("FRONTEND_URL"))
	if url == "" {
		url = strings.TrimSpace(os.Getenv("FRONTEND_MANAJEMEN_URL"))
	}
	if url == "" {
		return "http://localhost:5173/login"
	}
	if !strings.HasSuffix(url, "/login") {
		return strings.TrimRight(url, "/") + "/login"
	}
	return url
}

func SubjectTimDiterimaKetua(kodeTim string) string {
	if strings.TrimSpace(kodeTim) != "" {
		return fmt.Sprintf("Selamat! Pendaftaran Kelompok (%s) Diterima & Akun Tim Aktif", kodeTim)
	}
	return "Selamat! Pendaftaran Kelompok Diterima & Seluruh Akun Tim Aktif"
}

// TemplateTimDiterimaKetua mengirim pemberitahuan ke Ketua Tim bahwa seluruh tim diterima
// dan akun semua anggota sudah aktif. Password anggota TIDAK disertakan demi keamanan.
func TemplateTimDiterimaKetua(namaKetua, kodeTim, bidang, tglMulai, tglSelesai string, anggota []AnggotaTimEmailItem) string {
	urlLogin := getLoginURL()
	var rowsHTML strings.Builder
	for _, a := range anggota {
		peranBadge := `<span style="background-color:#e2e8f0;color:#334155;font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;">Anggota</span>`
		if strings.EqualFold(a.Peran, "ketua") || a.Urutan == 1 {
			peranBadge = `<span style="background-color:#dbeafe;color:#1d4ed8;font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;">Ketua Tim</span>`
		}
		rowsHTML.WriteString(fmt.Sprintf(`
			<tr>
				<td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#0B1442;font-weight:700;">%s<br/><span style="font-size:11px;font-weight:400;color:#64748b;">%s</span></td>
				<td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;white-space:nowrap;">%s<br/><span style="font-size:10px;color:#059669;font-weight:700;">&#9989; Akun Aktif</span></td>
			</tr>
		`, html.EscapeString(a.Nama), html.EscapeString(a.Email), peranBadge))
	}

	return fmt.Sprintf(`
		<table width="100%%" cellpadding="0" cellspacing="0" style="background-color: #f1f5f9; font-family: 'Segoe UI', Arial, sans-serif;">
			<tr>
				<td align="center" style="padding: 24px 16px;">
					<table width="520" cellpadding="0" cellspacing="0" style="max-width: 520px; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(11,20,66,0.08);">
						<tr>
							<td bgcolor="#0B1442" style="background-color: #0B1442; background-image: linear-gradient(135deg, #0B1442, #1E3A8A, #00A5EC); padding: 32px 28px; text-align: center;">
								<p style="color: #ffffff; margin: 0; font-size: 17px; font-weight: 800; letter-spacing: 0.3px;">SIM Magang Diskominfo</p>
								<p style="color: rgba(255,255,255,0.65); margin: 4px 0 0; font-size: 10.5px; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 600;">Kabupaten Ponorogo</p>
							</td>
						</tr>
						<tr>
							<td bgcolor="#ffffff" style="background-color: #ffffff; padding: 34px 28px;">
								<table width="100%%" cellpadding="0" cellspacing="0">
									<tr>
										<td align="center" style="color: #0B1442; font-size: 18px; font-weight: 800; padding-bottom: 10px;">
											Pendaftaran Kelompok Diterima!
										</td>
									</tr>
									<tr>
										<td align="center" style="color: #475569; font-size: 13.5px; line-height: 1.7; padding-bottom: 16px;">
											Halo <strong style="color: #0B1442;">%s</strong> (Ketua Tim <strong>%s</strong>),<br/>
											seluruh pengajuan magang kelompok Anda pada bidang <strong>%s</strong> (periode <strong>%s s.d. %s</strong>) telah <strong style="color:#065f46;">DITERIMA</strong>.
										</td>
									</tr>
									<tr>
										<td>
											<table width="100%%" cellpadding="0" cellspacing="0" bgcolor="#f8fafc" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
												<tr>
													<td colspan="2" style="padding:10px 12px;background-color:#eff6ff;color:#1e3a8a;font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:0.8px;">
														Status Aktivasi Akun Tim (%d Peserta)
													</td>
												</tr>
												%s
											</table>
										</td>
									</tr>
									<tr><td style="height: 18px;"></td></tr>
									<tr>
										<td align="center" style="padding-bottom: 18px;">
											<a href="%s" target="_blank" style="display: inline-block; background-color: #004F9F; padding: 12px 32px; border-radius: 10px; color: #ffffff; font-size: 13px; font-weight: 700; text-decoration: none;">
												Masuk ke Portal Manajemen &rarr;
											</a>
										</td>
									</tr>
									<tr>
										<td>
											<table width="100%%" cellpadding="0" cellspacing="0" bgcolor="#f0f9ff" style="background-color: #f0f9ff; border-radius: 12px;">
												<tr>
													<td style="padding: 14px 16px; color: #0369a1; font-size: 12px; line-height: 1.6;">
														&#8505; <strong>Informasi Login:</strong> Anda sebagai Ketua Tim dapat masuk menggunakan <strong>email dan kata sandi akun pendaftaran Anda</strong>. Demi keamanan, kata sandi masing-masing anggota telah dikirimkan langsung secara terpisah ke alamat email pribadi tiap anggota.
													</td>
												</tr>
											</table>
										</td>
									</tr>
								</table>
							</td>
						</tr>
					</table>
					<p style="text-align: center; color: #94a3b8; font-size: 10px; margin-top: 20px; line-height: 1.6;">
						&copy; %d Dinas Komunikasi, Informatika dan Statistik<br/>Kabupaten Ponorogo
					</p>
				</td>
			</tr>
		</table>
	`, html.EscapeString(namaKetua), html.EscapeString(kodeTim), html.EscapeString(bidang), html.EscapeString(tglMulai), html.EscapeString(tglSelesai), len(anggota), rowsHTML.String(), urlLogin, time.Now().Year())
}

// TemplateAkunPesertaAnggotaTim mengirim kredensial acak pribadi langsung ke email anggota tim yang baru diaktifkan.
func TemplateAkunPesertaAnggotaTim(namaAnggota, namaKetua, kodeTim, bidang, tglMulai, tglSelesai, emailLogin, passwordBaru string) string {
	urlLogin := getLoginURL()
	return fmt.Sprintf(`
		<table width="100%%" cellpadding="0" cellspacing="0" style="background-color: #f1f5f9; font-family: 'Segoe UI', Arial, sans-serif;">
			<tr>
				<td align="center" style="padding: 24px 16px;">
					<table width="480" cellpadding="0" cellspacing="0" style="max-width: 480px; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(11,20,66,0.08);">
						<tr>
							<td bgcolor="#0B1442" style="background-color: #0B1442; background-image: linear-gradient(135deg, #0B1442, #1E3A8A, #00A5EC); padding: 32px 28px; text-align: center;">
								<p style="color: #ffffff; margin: 0; font-size: 17px; font-weight: 800; letter-spacing: 0.3px;">SIM Magang Diskominfo</p>
								<p style="color: rgba(255,255,255,0.65); margin: 4px 0 0; font-size: 10.5px; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 600;">Kabupaten Ponorogo</p>
							</td>
						</tr>
						<tr>
							<td bgcolor="#ffffff" style="background-color: #ffffff; padding: 34px 28px;">
								<table width="100%%" cellpadding="0" cellspacing="0">
									<tr>
										<td align="center" style="color: #0B1442; font-size: 18px; font-weight: 800; padding-bottom: 10px;">
											Akun Portal Magang Anda Telah Aktif
										</td>
									</tr>
									<tr>
										<td align="center" style="color: #475569; font-size: 13.5px; line-height: 1.7; padding-bottom: 18px;">
											Halo <strong style="color: #0B1442;">%s</strong>,<br/>
											pendaftaran magang kelompok Anda (Tim <strong>%s</strong>, Ketua: <strong>%s</strong>) di bidang <strong>%s</strong> (%s s.d. %s) telah <strong style="color:#065f46;">DITERIMA</strong>.
										</td>
									</tr>
									<tr>
										<td>
											<table width="100%%" cellpadding="0" cellspacing="0" bgcolor="#f8fafc" style="background-color: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0;">
												<tr>
													<td style="padding: 18px 20px;">
														<p style="color: #94a3b8; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; margin: 0 0 4px;">Email Login Anda</p>
														<p style="color: #0B1442; font-size: 14px; font-weight: 800; margin: 0 0 14px;">%s</p>
														<p style="color: #94a3b8; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; margin: 0 0 4px;">Kata Sandi Sementara</p>
														<p style="color: #0B1442; font-size: 15px; font-weight: 800; font-family: monospace; margin: 0;">%s</p>
													</td>
												</tr>
											</table>
										</td>
									</tr>
									<tr><td style="height: 20px;"></td></tr>
									<tr>
										<td align="center" style="padding-bottom: 20px;">
											<a href="%s" target="_blank" style="display: inline-block; background-color: #004F9F; padding: 12px 32px; border-radius: 10px; color: #ffffff; font-size: 13px; font-weight: 700; text-decoration: none;">
												Masuk ke SIM Magang &rarr;
											</a>
										</td>
									</tr>
									<tr>
										<td>
											<table width="100%%" cellpadding="0" cellspacing="0" bgcolor="#fffbeb" style="background-color: #fffbeb; border: 1px solid #fcd34d; border-radius: 12px;">
												<tr>
													<td style="padding: 14px 16px; color: #92400e; font-size: 12px; line-height: 1.6;">
														&#9888; <strong>Penting:</strong> Demi keamanan akun pribadi Anda, disarankan untuk segera mengganti kata sandi sementara di atas setelah login melalui menu <strong>Kelola Akun &rarr; Keamanan</strong>. Jangan bagikan kata sandi ini kepada siapa pun.
													</td>
												</tr>
											</table>
										</td>
									</tr>
								</table>
							</td>
						</tr>
					</table>
					<p style="text-align: center; color: #94a3b8; font-size: 10px; margin-top: 20px; line-height: 1.6;">
						&copy; %d Dinas Komunikasi, Informatika dan Statistik<br/>Kabupaten Ponorogo
					</p>
				</td>
			</tr>
		</table>
	`, html.EscapeString(namaAnggota), html.EscapeString(kodeTim), html.EscapeString(namaKetua), html.EscapeString(bidang), html.EscapeString(tglMulai), html.EscapeString(tglSelesai), html.EscapeString(emailLogin), html.EscapeString(passwordBaru), urlLogin, time.Now().Year())
}

func SubjectAkunPesertaDibuat() string {
	return "Selamat! Pendaftaran Diterima & Akun Magang Anda Telah Aktif"
}

func TemplateAkunPesertaDibuat(namaLengkap, emailLogin, passwordDesc string) string {
	if passwordDesc == "" {
		passwordDesc = "Gunakan kata sandi yang Anda daftarkan"
	}
	urlLogin := getLoginURL()

	return fmt.Sprintf(`
		<table width="100%%" cellpadding="0" cellspacing="0" style="background-color: #f1f5f9; font-family: 'Segoe UI', Arial, sans-serif;">
			<tr>
				<td align="center" style="padding: 24px 16px;">
					<table width="480" cellpadding="0" cellspacing="0" style="max-width: 480px; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(11,20,66,0.08);">

						<!-- Header gradient -->
						<tr>
							<td bgcolor="#0B1442" style="background-color: #0B1442; background-image: linear-gradient(135deg, #0B1442, #1E3A8A, #00A5EC); padding: 32px 28px; text-align: center;">
								<table cellpadding="0" cellspacing="0" align="center">
									<tr>
										<td width="52" height="52" align="center" valign="middle" bgcolor="#1a2a6c" style="background-color: rgba(255,255,255,0.15); border-radius: 14px; font-size: 22px; line-height: 52px;">
											&#127881;
										</td>
									</tr>
								</table>
								<p style="color: #ffffff; margin: 12px 0 0; font-size: 17px; font-weight: 800; letter-spacing: 0.3px;">SIM Magang Diskominfo</p>
								<p style="color: rgba(255,255,255,0.65); margin: 4px 0 0; font-size: 10.5px; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 600;">Kabupaten Ponorogo</p>
							</td>
						</tr>

						<!-- Body -->
						<tr>
							<td bgcolor="#ffffff" style="background-color: #ffffff; padding: 36px 28px;">
								<table width="100%%" cellpadding="0" cellspacing="0">
									<tr>
										<td align="center" style="color: #0B1442; font-size: 18px; font-weight: 800; padding-bottom: 12px;">
											Pendaftaran Diterima & Akun Telah Aktif
										</td>
									</tr>
									<tr>
										<td align="center" style="color: #475569; font-size: 13.5px; line-height: 1.7; padding-bottom: 4px;">
											Halo <strong style="color: #0B1442;">%s</strong>,
										</td>
									</tr>
									<tr>
										<td align="center" style="color: #64748b; font-size: 13px; line-height: 1.7; padding-bottom: 24px;">
											Selamat! Pendaftaran magang Anda di Dinas Komunikasi dan Informatika Kabupaten Ponorogo telah <strong style="color:#065f46;">DITERIMA</strong>. Akun portal peserta magang Anda telah diaktifkan secara otomatis.
										</td>
									</tr>

									<!-- Badge status -->
									<tr>
										<td align="center" style="padding-bottom: 20px;">
											<table cellpadding="0" cellspacing="0">
												<tr>
													<td bgcolor="#d1fae5" style="background-color: #d1fae5; border-radius: 999px; padding: 6px 16px;">
														<span style="color: #065f46; font-size: 11px; font-weight: 700;">&#9989; Akun Portal Aktif</span>
													</td>
												</tr>
											</table>
										</td>
									</tr>

									<!-- Kotak kredensial -->
									<tr>
										<td>
											<table width="100%%" cellpadding="0" cellspacing="0" bgcolor="#f8fafc" style="background-color: #f8fafc; border-radius: 12px;">
												<tr>
													<td style="padding: 18px 20px;">
														<p style="color: #94a3b8; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; margin: 0 0 4px;">Email Login</p>
														<p style="color: #0B1442; font-size: 14px; font-weight: 800; margin: 0 0 14px;">%s</p>
														<p style="color: #94a3b8; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; margin: 0 0 4px;">Kata Sandi</p>
														<p style="color: #0B1442; font-size: 14px; font-weight: 800; margin: 0;">%s</p>
													</td>
												</tr>
											</table>
										</td>
									</tr>
									<tr><td style="height: 20px;"></td></tr>

									<!-- Tombol login -->
									<tr>
										<td align="center" style="padding-bottom: 20px;">
											<table cellpadding="0" cellspacing="0">
												<tr>
													<td bgcolor="#004F9F" style="background-color: #004F9F; border-radius: 10px;">
														<a href="%s" target="_blank" style="display: inline-block; padding: 12px 32px; color: #ffffff; font-size: 13px; font-weight: 700; text-decoration: none;">
															Masuk ke SIM Magang &rarr;
														</a>
													</td>
												</tr>
											</table>
										</td>
									</tr>

									<!-- Kotak info -->
									<tr>
										<td>
											<table width="100%%" cellpadding="0" cellspacing="0" bgcolor="#f0f9ff" style="background-color: #f0f9ff; border-radius: 12px;">
												<tr>
													<td style="padding: 14px 16px;">
														<table cellpadding="0" cellspacing="0">
															<tr>
																<td valign="top" style="font-size: 14px; padding-right: 10px;">&#8505;</td>
																<td style="color: #0369a1; font-size: 12px; line-height: 1.6;">
																	Anda dapat langsung masuk ke portal magang menggunakan <strong>email aktif Anda</strong> dan <strong>kata sandi yang Anda buat saat pendaftaran</strong>.
																</td>
															</tr>
														</table>
													</td>
												</tr>
											</table>
										</td>
									</tr>
									<tr><td style="height: 20px;"></td></tr>

									<tr>
										<td style="border-top: 1px solid #e2e8f0; padding-top: 18px;">
											<p style="color: #94a3b8; font-size: 11px; line-height: 1.6; margin: 0; text-align: center;">
												Terima kasih telah bergabung dalam program magang SIM Magang Diskominfo Ponorogo.
											</p>
										</td>
									</tr>
								</table>
							</td>
						</tr>

					</table>

					<p style="text-align: center; color: #94a3b8; font-size: 10px; margin-top: 20px; line-height: 1.6;">
						&copy; %d Dinas Komunikasi, Informatika dan Statistik<br/>Kabupaten Ponorogo
					</p>
				</td>
			</tr>
		</table>
	`, namaLengkap, emailLogin, passwordDesc, urlLogin, time.Now().Year())
}

func SubjectResetPasswordPeserta() string {
	return "Password Akun Magang Anda Telah Direset"
}

func TemplateResetPasswordPeserta(namaLengkap, emailLogin, passwordBaru string) string {
	return fmt.Sprintf(`
		<table width="100%%" cellpadding="0" cellspacing="0" style="background-color: #f1f5f9; font-family: 'Segoe UI', Arial, sans-serif;">
			<tr>
				<td align="center" style="padding: 24px 16px;">
					<table width="480" cellpadding="0" cellspacing="0" style="max-width: 480px; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(11,20,66,0.08);">

						<!-- Header gradient -->
						<tr>
							<td bgcolor="#0B1442" style="background-color: #0B1442; background-image: linear-gradient(135deg, #0B1442, #1E3A8A, #00A5EC); padding: 32px 28px; text-align: center;">
								<table cellpadding="0" cellspacing="0" align="center">
									<tr>
										<td width="52" height="52" align="center" valign="middle" bgcolor="#1a2a6c" style="background-color: rgba(255,255,255,0.15); border-radius: 14px; font-size: 22px; line-height: 52px;">
											&#128273;
										</td>
									</tr>
								</table>
								<p style="color: #ffffff; margin: 12px 0 0; font-size: 17px; font-weight: 800; letter-spacing: 0.3px;">SIM Magang Diskominfo</p>
								<p style="color: rgba(255,255,255,0.65); margin: 4px 0 0; font-size: 10.5px; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 600;">Kabupaten Ponorogo</p>
							</td>
						</tr>

						<!-- Body -->
						<tr>
							<td bgcolor="#ffffff" style="background-color: #ffffff; padding: 36px 28px;">
								<table width="100%%" cellpadding="0" cellspacing="0">
									<tr>
										<td align="center" style="color: #0B1442; font-size: 18px; font-weight: 800; padding-bottom: 12px;">
											Password Akun Anda Telah Direset
										</td>
									</tr>
									<tr>
										<td align="center" style="color: #475569; font-size: 13.5px; line-height: 1.7; padding-bottom: 4px;">
											Halo <strong style="color: #0B1442;">%s</strong>,
										</td>
									</tr>
									<tr>
										<td align="center" style="color: #64748b; font-size: 13px; line-height: 1.7; padding-bottom: 24px;">
											Password akun magang Anda telah direset oleh admin. Berikut kredensial terbaru Anda untuk mengakses sistem SIM Magang.
										</td>
									</tr>

									<!-- Badge status -->
									<tr>
										<td align="center" style="padding-bottom: 20px;">
											<table cellpadding="0" cellspacing="0">
												<tr>
													<td bgcolor="#fef3c7" style="background-color: #fef3c7; border-radius: 999px; padding: 6px 16px;">
														<span style="color: #92400e; font-size: 11px; font-weight: 700;">&#128273; Password Direset</span>
													</td>
												</tr>
											</table>
										</td>
									</tr>

									<!-- Kotak kredensial -->
									<tr>
										<td>
											<table width="100%%" cellpadding="0" cellspacing="0" bgcolor="#f8fafc" style="background-color: #f8fafc; border-radius: 12px;">
												<tr>
													<td style="padding: 18px 20px;">
														<p style="color: #94a3b8; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; margin: 0 0 4px;">Email Login</p>
														<p style="color: #0B1442; font-size: 14px; font-weight: 800; margin: 0 0 14px;">%s</p>
														<p style="color: #94a3b8; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; margin: 0 0 4px;">Password Baru</p>
														<p style="color: #0B1442; font-size: 14px; font-weight: 800; margin: 0;">%s</p>
													</td>
												</tr>
											</table>
										</td>
									</tr>
									<tr><td style="height: 20px;"></td></tr>

									<!-- Tombol login -->
									<tr>
										<td align="center" style="padding-bottom: 20px;">
											<table cellpadding="0" cellspacing="0">
												<tr>
													<td bgcolor="#004F9F" style="background-color: #004F9F; border-radius: 10px;">
														<a href="%s" target="_blank" style="display: inline-block; padding: 12px 32px; color: #ffffff; font-size: 13px; font-weight: 700; text-decoration: none;">
															Masuk ke SIM Magang &rarr;
														</a>
													</td>
												</tr>
											</table>
										</td>
									</tr>

									<!-- Kotak info -->
									<tr>
										<td>
											<table width="100%%" cellpadding="0" cellspacing="0" bgcolor="#fffbeb" style="background-color: #fffbeb; border-radius: 12px;">
												<tr>
													<td style="padding: 14px 16px;">
														<table cellpadding="0" cellspacing="0">
															<tr>
																<td valign="top" style="font-size: 14px; padding-right: 10px;">&#9888;</td>
																<td style="color: #92400e; font-size: 12px; line-height: 1.6;">
																	Jika Anda tidak meminta reset password ini, segera hubungi admin. Disarankan untuk segera mengganti password setelah login.
																</td>
															</tr>
														</table>
													</td>
												</tr>
											</table>
										</td>
									</tr>
									<tr><td style="height: 20px;"></td></tr>

									<tr>
										<td style="border-top: 1px solid #e2e8f0; padding-top: 18px;">
											<p style="color: #94a3b8; font-size: 11px; line-height: 1.6; margin: 0; text-align: center;">
												Terima kasih telah menggunakan portal SIM Magang Diskominfo Ponorogo.
											</p>
										</td>
									</tr>
								</table>
							</td>
						</tr>

					</table>

					<p style="text-align: center; color: #94a3b8; font-size: 10px; margin-top: 20px; line-height: 1.6;">
						&copy; %d Dinas Komunikasi, Informatika dan Statistik<br/>Kabupaten Ponorogo
					</p>
				</td>
			</tr>
		</table>
	`, namaLengkap, emailLogin, passwordBaru, getLoginURL(), time.Now().Year())
}

func SubjectMentorDitugaskan() string {
	return "Mentor Pembimbing Magang Anda Telah Ditentukan"
}

func TemplateMentorDitugaskan(namaLengkap, mentorNama, mentorJabatan, bidang string) string {
	if mentorJabatan == "" {
		mentorJabatan = "-"
	}
	return fmt.Sprintf(`
		<table width="100%%" cellpadding="0" cellspacing="0" style="background-color: #f1f5f9; font-family: 'Segoe UI', Arial, sans-serif;">
			<tr>
				<td align="center" style="padding: 24px 16px;">
					<table width="480" cellpadding="0" cellspacing="0" style="max-width: 480px; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(11,20,66,0.08);">

						<tr>
							<td bgcolor="#0B1442" style="background-color: #0B1442; background-image: linear-gradient(135deg, #0B1442, #1E3A8A, #00A5EC); padding: 32px 28px; text-align: center;">
								<table cellpadding="0" cellspacing="0" align="center">
									<tr>
										<td width="52" height="52" align="center" valign="middle" bgcolor="#1a2a6c" style="background-color: rgba(255,255,255,0.15); border-radius: 14px; font-size: 22px; line-height: 52px;">
											&#128101;
										</td>
									</tr>
								</table>
								<p style="color: #ffffff; margin: 12px 0 0; font-size: 17px; font-weight: 800; letter-spacing: 0.3px;">SIM Magang Diskominfo</p>
								<p style="color: rgba(255,255,255,0.65); margin: 4px 0 0; font-size: 10.5px; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 600;">Kabupaten Ponorogo</p>
							</td>
						</tr>

						<tr>
							<td bgcolor="#ffffff" style="background-color: #ffffff; padding: 36px 28px;">
								<table width="100%%" cellpadding="0" cellspacing="0">
									<tr>
										<td align="center" style="color: #0B1442; font-size: 18px; font-weight: 800; padding-bottom: 12px;">
											Mentor Pembimbing Anda Telah Ditentukan
										</td>
									</tr>
									<tr>
										<td align="center" style="color: #475569; font-size: 13.5px; line-height: 1.7; padding-bottom: 4px;">
											Halo <strong style="color: #0B1442;">%s</strong>,
										</td>
									</tr>
									<tr>
										<td align="center" style="color: #64748b; font-size: 13px; line-height: 1.7; padding-bottom: 24px;">
											Admin telah menentukan mentor pembimbing untuk Anda selama masa magang di bidang <strong style="color:#0B1442;">%s</strong>.
										</td>
									</tr>

									<tr>
										<td align="center" style="padding-bottom: 20px;">
											<table cellpadding="0" cellspacing="0">
												<tr>
													<td bgcolor="#e0e7ff" style="background-color: #e0e7ff; border-radius: 999px; padding: 6px 16px;">
														<span style="color: #3730a3; font-size: 11px; font-weight: 700;">&#128101; Mentor Ditugaskan</span>
													</td>
												</tr>
											</table>
										</td>
									</tr>

									<tr>
										<td>
											<table width="100%%" cellpadding="0" cellspacing="0" bgcolor="#f8fafc" style="background-color: #f8fafc; border-radius: 12px;">
												<tr>
													<td style="padding: 18px 20px;">
														<p style="color: #94a3b8; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; margin: 0 0 4px;">Nama Mentor</p>
														<p style="color: #0B1442; font-size: 14px; font-weight: 800; margin: 0 0 14px;">%s</p>
														<p style="color: #94a3b8; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; margin: 0 0 4px;">Jabatan</p>
														<p style="color: #0B1442; font-size: 14px; font-weight: 800; margin: 0;">%s</p>
													</td>
												</tr>
											</table>
										</td>
									</tr>
									<tr><td style="height: 20px;"></td></tr>

									<tr>
										<td>
											<table width="100%%" cellpadding="0" cellspacing="0" bgcolor="#f0f9ff" style="background-color: #f0f9ff; border-radius: 12px;">
												<tr>
													<td style="padding: 14px 16px;">
														<table cellpadding="0" cellspacing="0">
															<tr>
																<td valign="top" style="font-size: 14px; padding-right: 10px;">&#8505;</td>
																<td style="color: #0369a1; font-size: 12px; line-height: 1.6;">
																	Mentor Anda akan membantu membimbing selama proses magang berlangsung. Anda dapat menghubungi mentor melalui koordinasi yang telah ditentukan oleh admin.
																</td>
															</tr>
														</table>
													</td>
												</tr>
											</table>
										</td>
									</tr>
									<tr><td style="height: 20px;"></td></tr>

									<tr>
										<td style="border-top: 1px solid #e2e8f0; padding-top: 18px;">
											<p style="color: #94a3b8; font-size: 11px; line-height: 1.6; margin: 0; text-align: center;">
												Silakan cek dashboard pendaftaran untuk informasi lebih lanjut.
											</p>
										</td>
									</tr>
								</table>
							</td>
						</tr>

					</table>

					<p style="text-align: center; color: #94a3b8; font-size: 10px; margin-top: 20px; line-height: 1.6;">
						&copy; %d Dinas Komunikasi, Informatika dan Statistik<br/>Kabupaten Ponorogo
					</p>
				</td>
			</tr>
		</table>
	`, namaLengkap, bidang, mentorNama, mentorJabatan, time.Now().Year())
}