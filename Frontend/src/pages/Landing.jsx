import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import campusPhoto from '../assets/gedung-kampus.png';
import {
  Building2,
  ArrowRight,
  Smartphone,
  Monitor,
  Globe,
  Download,
  ChevronDown,
  ChevronUp,
  Sun,
  Moon,
  LogIn,
} from 'lucide-react';
import './Landing.css';

const ANDROID_APK_URL =
  'https://github.com/Ibaleuu/silafas-kampus/releases/latest/download/SILAFAS-Kampus-Android.apk';
const WINDOWS_EXE_URL =
  'https://github.com/Ibaleuu/silafas-kampus/releases/latest/download/SILAFAS-Kampus-Windows.exe';

const FAQ_ITEMS = [
  {
    q: 'Bagaimana cara mendaftar akun mahasiswa?',
    a: 'Klik "Daftar Pakai NIM", lalu masukkan Nama Lengkap, NIM (6–20 digit angka, contoh: 2344190009), dan Kata Sandi minimal 8 karakter. Tidak perlu email khusus untuk mendaftar.',
  },
  {
    q: 'Apa perbedaan Laporan Fasilitas dan Keluhan Mahasiswa?',
    a: 'Laporan Fasilitas digunakan untuk kerusakan sarana fisik (AC, proyektor, listrik, sanitasi) dengan pilihan gedung, lantai, ruangan, dan foto bukti. Keluhan Mahasiswa digunakan untuk kendala perkuliahan, administrasi, kebersihan, atau layanan kampus tanpa wajib foto.',
  },
  {
    q: 'Bagaimana jika foto dari kamera HP ukurannya lebih dari 2 MB?',
    a: 'Tenang! SILAFAS otomatis mengompres dan menyesuaikan ukuran foto kamera HP langsung di browser sebelum diunggah, sehingga upload tetap cepat dan tidak gagal.',
  },
  {
    q: 'Apakah laporan yang sudah dikirim bisa diedit atau dibatalkan?',
    a: 'Ya! Selama status laporan masih "Menunggu Verifikasi" (Diajukan), mahasiswa dapat mengedit isi/lokasi/foto atau membatalkan laporan langsung dari dashboard.',
  },
  {
    q: 'Bagaimana jika saya lupa kata sandi akun?',
    a: 'Hubungi petugas Admin kampus agar dilakukan Reset Sandi dari menu Pengguna. Setelah masuk menggunakan sandi sementara, Anda bisa langsung menggantinya sendiri di menu Profil & Sandi.',
  },
];

export function Landing() {
  const { isDark, toggleTheme } = useTheme();
  const [stats, setStats] = useState(null);
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    api.getPublicStats()
      .then((res) => setStats(res.data || null))
      .catch(() => {});
  }, []);

  return (
    <div className="landing-page">
      {/* Sticky Top Navbar */}
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <div className="landing-brand">
            <div className="landing-brand-icon" aria-hidden="true">
              <Building2 size={21} />
            </div>
            <div>
              <div className="landing-brand-title">SILAFAS Kampus</div>
              <div className="landing-brand-sub">Portal Pengaduan UPI Y.A.I</div>
            </div>
          </div>

          <div className="landing-nav-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm theme-toggle-btn"
              onClick={toggleTheme}
              aria-label={isDark ? 'Mode Terang' : 'Mode Gelap'}
              title={isDark ? 'Mode Terang' : 'Mode Gelap'}
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <Link to="/login" className="btn btn-secondary btn-sm">
              <LogIn size={15} /> Masuk
            </Link>
            <Link to="/register" className="btn btn-primary btn-sm">
              Daftar NIM
            </Link>
          </div>
        </div>
      </header>

      <main className="landing-container">
        {/* Hero */}
        <section className="landing-hero">
          <div>
            <span className="landing-pill">
              <span className="landing-pill-dot" />
              Aktif Real-Time · UPI Y.A.I
            </span>
            <h1 className="landing-title">
              Laporkan Kendala Fasilitas Kampus{' '}
              <span className="landing-title-accent">Cepat &amp; Transparan</span>
            </h1>
            <p className="landing-lead">
              Kirim laporan kerusakan kelas, AC, proyektor, sanitasi, atau keluhan perkuliahan lengkap dengan foto bukti. Pantau progres penanganan dari verifikasi hingga selesai beserta foto hasil perbaikan.
            </p>
            <div className="landing-cta-row">
              <Link to="/register" className="btn btn-primary btn-lg">
                Daftar Pakai NIM <ArrowRight size={18} />
              </Link>
              <Link to="/login" className="btn btn-secondary btn-lg">
                Masuk ke Akun
              </Link>
            </div>
          </div>

          <div className="landing-hero-media">
            <img
              src={campusPhoto}
              alt="Gedung Kampus Universitas Persada Indonesia Y.A.I"
            />
          </div>
        </section>

        {/* Live Transparency Stats */}
        <section className="landing-stats" aria-label="Statistik transparansi layanan">
          <div className="landing-stat-card">
            <div className="landing-stat-value">{stats ? stats.total_reports : '—'}</div>
            <div className="landing-stat-label">Total Laporan Masuk</div>
          </div>
          <div className="landing-stat-card">
            <div className="landing-stat-value" style={{ color: 'var(--primary-600)' }}>
              {stats ? stats.in_progress : '—'}
            </div>
            <div className="landing-stat-label">Sedang Ditangani</div>
          </div>
          <div className="landing-stat-card">
            <div className="landing-stat-value" style={{ color: '#10b981' }}>
              {stats ? stats.completed : '—'}
            </div>
            <div className="landing-stat-label">Selesai Ditindaklanjuti</div>
          </div>
          <div className="landing-stat-card">
            <div className="landing-stat-value" style={{ color: '#f59e0b' }}>
              {stats ? stats.total_students : '—'}
            </div>
            <div className="landing-stat-label">Mahasiswa Terdaftar</div>
          </div>
        </section>

        {/* 3 Steps */}
        <section className="landing-section">
          <div className="landing-section-head">
            <div className="landing-section-kicker">Alur Singkat</div>
            <h2 className="landing-section-title">Cukup 3 Langkah untuk Melapor</h2>
            <p className="landing-section-sub">
              Dirancang ringkas supaya mahasiswa bisa mengirim laporan langsung dari HP saat menemukan kendala.
            </p>
          </div>

          <div className="landing-steps-grid">
            <div className="landing-step-card">
              <div className="landing-step-num">01</div>
              <h3 className="landing-step-title">Daftar Pakai NIM</h3>
              <p className="landing-step-desc">
                Buat akun mahasiswa dalam hitungan detik menggunakan NIM Anda, lalu langsung masuk ke dashboard.
              </p>
            </div>
            <div className="landing-step-card">
              <div className="landing-step-num">02</div>
              <h3 className="landing-step-title">Kirim Laporan + Foto</h3>
              <p className="landing-step-desc">
                Pilih lokasi gedung/lantai/ruangan dan unggah foto kerusakan (dikompres otomatis), atau kirim keluhan layanan.
              </p>
            </div>
            <div className="landing-step-card">
              <div className="landing-step-num">03</div>
              <h3 className="landing-step-title">Pantau &amp; Diskusi Real-Time</h3>
              <p className="landing-step-desc">
                Terima notifikasi perubahan status, berdiskusi 2 arah dengan petugas, lihat foto sesudah perbaikan, dan beri penilaian.
              </p>
            </div>
          </div>
        </section>

        {/* Download Apps Section */}
        <section id="download" className="landing-section">
          <div className="landing-section-head">
            <div className="landing-section-kicker">Multi-Platform</div>
            <h2 className="landing-section-title">Akses di Web, Android, &amp; Windows</h2>
            <p className="landing-section-sub">
              Semua versi tersinkron real-time ke server yang sama dan selalu otomatis mendapatkan fitur terbaru.
            </p>
          </div>

          <div className="landing-download-grid">
            <div className="landing-download-card">
              <div className="landing-download-icon dl-android">
                <Smartphone size={24} />
              </div>
              <h3 className="landing-download-title">Aplikasi Android (.apk)</h3>
              <p className="landing-download-desc">
                Super ringan (~17 KB), mendukung upload foto dari galeri HP dan navigasi tombol back native Android.
              </p>
              <a href={ANDROID_APK_URL} className="btn btn-primary" style={{ width: '100%' }}>
                <Download size={16} /> Unduh APK Android
              </a>
            </div>

            <div className="landing-download-card">
              <div className="landing-download-icon dl-windows">
                <Monitor size={24} />
              </div>
              <h3 className="landing-download-title">Aplikasi Windows (.exe)</h3>
              <p className="landing-download-desc">
                Versi desktop portable 64-bit untuk laptop/PC Windows — cukup klik 2× langsung jalan tanpa instalasi rumit.
              </p>
              <a href={WINDOWS_EXE_URL} className="btn btn-secondary" style={{ width: '100%' }}>
                <Download size={16} /> Unduh EXE Windows
              </a>
            </div>

            <div className="landing-download-card">
              <div className="landing-download-icon dl-web">
                <Globe size={24} />
              </div>
              <h3 className="landing-download-title">Web App &amp; iPhone (PWA)</h3>
              <p className="landing-download-desc">
                Buka langsung tanpa unduh file, atau pilih &ldquo;Tambahkan ke Layar Utama&rdquo; di Chrome/Safari untuk ikon aplikasi instan.
              </p>
              <Link to="/register" className="btn btn-secondary" style={{ width: '100%' }}>
                Buka Web App <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="landing-section">
          <div className="landing-section-head">
            <div className="landing-section-kicker">Panduan &amp; FAQ</div>
            <h2 className="landing-section-title">Pertanyaan yang Sering Diajukan</h2>
          </div>

          <div className="faq-list">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="faq-item">
                  <button
                    type="button"
                    className="faq-question"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                  {isOpen && <div className="faq-answer">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <span>
            <strong>SILAFAS Kampus</strong> · Universitas Persada Indonesia Y.A.I
          </span>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <Link to="/login">Masuk</Link>
            <Link to="/register">Daftar Mahasiswa</Link>
            <a href="https://github.com/Ibaleuu/silafas-kampus/releases/tag/v1.0.0" target="_blank" rel="noreferrer">
              Rilis Aplikasi
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
