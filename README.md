# SILAFAS — Web Pelaporan Kampus

## 📌 Tentang Project

SILAFAS membantu mahasiswa melaporkan kerusakan fasilitas dan menyampaikan keluhan terkait perkuliahan atau layanan kampus. Petugas kampus menangani laporan dari satu dashboard, dan mahasiswa dapat mengikuti perkembangan laporannya.

## 🎯 Tujuan

- Memudahkan mahasiswa menyampaikan laporan fasilitas dan keluhan kampus.
- Membantu pihak kampus menerima dan mengelola laporan secara terpusat.
- Memudahkan pemantauan status laporan.
- Membuat proses pelaporan lebih terstruktur dan terdokumentasi.

## 👥 Pembagian Role

### 💻 Backend Developer

Backend bertanggung jawab terhadap bagian sistem yang berjalan di belakang layar dan memastikan data dapat diproses dengan baik.

Tanggung jawab utama:

- Membuat dan mengelola database.
- Membuat API yang digunakan oleh frontend.
- Membuat sistem login dan autentikasi.
- Mengelola data pengguna.
- Mengelola data laporan kerusakan.
- Mengelola data lokasi fasilitas seperti gedung, lantai, dan ruangan.
- Mengelola upload dan penyimpanan foto laporan.
- Mengelola deskripsi kerusakan.
- Mengatur perubahan status laporan.
- Mengatur hak akses berdasarkan role pengguna.
- Memastikan mahasiswa hanya dapat mengakses laporan miliknya sendiri.
- Memastikan admin dapat mengakses seluruh laporan mahasiswa.
- Melakukan pengujian API dan memperbaiki bug pada sisi backend.

### 🎨 UI/UX Designer

UI/UX bertanggung jawab dalam merancang tampilan dan pengalaman pengguna sebelum diimplementasikan ke dalam website.

Tanggung jawab utama:

- Membuat user flow.
- Membuat wireframe.
- Membuat desain tampilan website menggunakan Figma.
- Menentukan layout, warna, typography, button, form, dan komponen lainnya.
- Memastikan desain mudah dipahami dan digunakan oleh user.
- Menyiapkan desain untuk halaman mahasiswa dan admin.
- Merancang form pelaporan yang memuat informasi kerusakan dan lokasi fasilitas.
- Merancang tampilan berdasarkan hak akses masing-masing role.
- Menyesuaikan desain berdasarkan hasil diskusi dan kebutuhan sistem.

### 🖥️ Frontend Developer

Frontend bertanggung jawab mengubah desain UI/UX menjadi website yang dapat digunakan dan menghubungkannya dengan sistem backend.

Tanggung jawab utama:

- Mengimplementasikan desain dari Figma ke dalam website.
- Membuat halaman dan komponen website.
- Membuat form input laporan.
- Membuat input lokasi kerusakan seperti gedung, lantai, dan ruangan.
- Membuat input deskripsi kerusakan.
- Membuat fitur upload foto kerusakan.
- Membuat dashboard mahasiswa dan admin.
- Menampilkan laporan sesuai dengan hak akses pengguna.
- Menghubungkan frontend dengan API backend.
- Menampilkan data dari backend ke dalam website.
- Membuat validasi pada input pengguna.
- Memastikan website responsive dan dapat digunakan dengan baik.
- Melakukan testing dan memperbaiki bug pada sisi frontend.

## Kebutuhan proyek

Dokumen ini menjadi acuan untuk desain UI/UX, frontend, backend, dan database. Statusnya usulan untuk review tim melalui [issue #1](https://github.com/alyadwi0505/web-pelaporan-fasilitas-kampus/issues/1).

### Peran dan fitur pengguna

| Fitur | Mahasiswa (`mahasiswa`) | Petugas kampus (`admin`) |
| --- | --- | --- |
| Akses akun | Daftar dan masuk | Masuk dengan akun petugas |
| Pengajuan | Kirim laporan fasilitas atau keluhan mahasiswa | Terima laporan di dashboard admin |
| Daftar dan detail | Lihat riwayat, status, dan catatan admin pada laporan sendiri | Lihat laporan, informasi pelapor, status, lokasi, dan foto yang tersedia |
| Penyaringan | Cari laporan sendiri dan saring berdasarkan status | Cari laporan dan saring berdasarkan jenis, status, atau gedung |
| Perubahan laporan | Edit kategori, deskripsi, dan urgensi keluhan sendiri atau batalkan dengan konfirmasi selama status `Diajukan` | Perbarui status dan catatan tindak lanjut |

### Data pengajuan

| Informasi | Laporan fasilitas | Keluhan mahasiswa |
| --- | --- | --- |
| Jenis | `facility` | `complaint` |
| Kategori | Wajib, misalnya AC, proyektor, atau sanitasi | Wajib, misalnya perkuliahan, administrasi, kebersihan, atau keamanan |
| Gedung, lantai, dan ruangan | Ketiganya wajib diisi | Formulir keluhan tidak meminta lokasi fisik |
| Deskripsi | Wajib, jelaskan kerusakan dan dampaknya | Wajib, jelaskan masalah dan kapan terjadi |
| Foto | Wajib, JPG, JPEG, atau PNG hingga 2 MB | Formulir keluhan tidak menerima foto |
| Urgensi | Standar `Sedang` pada formulir fasilitas | `Rendah`, `Sedang`, atau `Tinggi`, dengan pilihan awal `Sedang` |

Formulir web menerima deskripsi 10–1.000 karakter. Sistem menetapkan pemilik, status awal, dan waktu pengajuan secara otomatis. Petugas dapat memberikan catatan tindak lanjut hingga 2.000 karakter, misalnya perubahan jadwal kelas setelah dikonfirmasi.

### Alur penanganan

| Status API | Tampilan | Makna |
| --- | --- | --- |
| `Diajukan` | Menunggu Verifikasi | Laporan diterima dan menunggu pemeriksaan. |
| `Diverifikasi` | Diverifikasi | Petugas sudah memeriksa laporan. |
| `Diproses` | Sedang Diproses | Petugas sedang menindaklanjuti laporan. |
| `Selesai` | Selesai | Petugas telah menyelesaikan tindak lanjut. |

Urutan penanganan yang diharapkan adalah `Diajukan` → `Diverifikasi` → `Diproses` → `Selesai`. Admin memilih status dari empat nilai tersebut dan dapat menyimpan catatan secara terpisah. Mahasiswa dapat memuat status terbaru dari riwayat laporannya.

### Kebutuhan database

| Tabel | Data utama |
| --- | --- |
| `users` | ID, nama, email unik, hash kata sandi, peran, dan waktu pencatatan. Registrasi publik membuat akun mahasiswa. |
| `reports` | ID, `user_id`, jenis, kategori, lokasi, deskripsi, path foto, status, urgensi, catatan admin, dan waktu pencatatan. Lokasi, foto, dan catatan dapat bernilai `null` sesuai jenis dan kondisi laporan. |
| `personal_access_tokens` | Data token autentikasi Laravel Sanctum yang terhubung dengan akun. |

Satu akun dapat memiliki banyak laporan. `reports.user_id` mereferensikan `users.id`. Berkas foto disimpan melalui penyimpanan Laravel, sedangkan tabel laporan menyimpan path-nya. Skema ada di [migration Laravel](backend/database/migrations/).

### Kebutuhan API

| Metode dan endpoint | Akses | Fungsi |
| --- | --- | --- |
| `POST /api/auth/register` | Publik | Daftar sebagai mahasiswa. |
| `POST /api/auth/login` | Publik | Autentikasi dan buat token Sanctum. |
| `GET /api/user` | Token pengguna | Ambil profil akun yang aktif. |
| `POST /api/reports` | Token pengguna | Ajukan laporan. Pengajuan melalui UI tersedia di dashboard mahasiswa. |
| `GET /api/reports/my-reports` | Token pengguna | Ambil laporan milik akun yang aktif. |
| `PATCH /api/reports/{id}` | Mahasiswa pemilik | Ubah kategori, deskripsi, atau urgensi keluhan berstatus `Diajukan`. |
| `DELETE /api/reports/{id}` | Mahasiswa pemilik | Batalkan keluhan berstatus `Diajukan`. |
| `GET /api/admin/reports` | Admin | Ambil daftar laporan dan informasi pelapor. Filter API mendukung `status` dan `gedung`. |
| `PATCH /api/admin/reports/{id}/status` | Admin | Perbarui status, catatan tindak lanjut, atau keduanya. |

Endpoint terlindungi menggunakan token `Bearer`. Pengajuan dengan foto menggunakan `multipart/form-data`. Kontrak rute ada di [Laravel API](backend/routes/api.php).

## 📌 GitHub Workflow

Setiap anggota mengerjakan tugas berdasarkan ticket/issue yang telah diberikan.

Alur pengerjaan:

**Issue → Branch → Coding/Design → Pull Request → Review → Merge → Done**

Setiap anggota diharapkan:

- Mengerjakan tugas sesuai issue yang diberikan.
- Membuat branch untuk setiap pekerjaan.
- Tidak langsung melakukan perubahan pada branch utama.
- Membuat Pull Request setelah pekerjaan selesai.
- Melakukan review sebelum perubahan di-merge.
- Menutup issue setelah pekerjaan selesai dan sudah di-merge.

## Struktur dan cara menjalankan

- [Frontend](Frontend/) menggunakan React dan Vite. Jalankan `npm ci` dan `npm run dev` dari folder tersebut.
- [Backend](backend/) menyediakan API Laravel dengan Sanctum dan MySQL. Ikuti [panduan konfigurasi backend](backend/README.md), lalu jalankan `php artisan storage:link` dari folder `backend` jika tautan penyimpanan untuk foto belum tersedia.
