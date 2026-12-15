import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import {
  Building2,
  ArrowRight,
  Loader2,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Camera,
  MessageSquare,
  Activity,
  ShieldCheck,
} from 'lucide-react';
import campusPhoto from '../assets/gedung-kampus.png';
import './Login.css';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    api.warmUp();
  }, []);

  const validate = () => {
    const errs = {};
    if (!email.trim()) {
      errs.email = 'Email wajib diisi.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errs.email = 'Format email tidak valid.';
    }

    if (!password) {
      errs.password = 'Password wajib diisi.';
    } else if (password.length < 6) {
      errs.password = 'Password minimal 6 karakter.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      const user = await login(email, password);
      showToast(`Selamat datang kembali, ${user.name}!`, 'success');
      if (user.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      showToast(err.message || 'Email atau password salah.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-form-panel">
          <div className="auth-brand-row">
            <div className="auth-brand-icon" aria-hidden="true">
              <Building2 size={24} />
            </div>
            <div>
              <div className="auth-brand-name">SILAFAS Kampus</div>
              <div className="auth-brand-sub">Portal Pengaduan Kampus</div>
            </div>
          </div>

          <h1 className="auth-heading">Masuk ke Akun Anda</h1>
          <p className="auth-lead">
            Laporkan kerusakan fasilitas atau keluhan perkuliahan dan pantau tindak lanjutnya secara langsung.
          </p>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">
                Alamat Email <span className="required">*</span>
              </label>
              <div className="auth-input-wrap">
                <span className="auth-input-icon" aria-hidden="true">
                  <Mail size={17} />
                </span>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  className={`form-control ${errors.email ? 'error' : ''}`}
                  placeholder="nama@kampus.ac.id"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors({ ...errors, email: '' });
                  }}
                  disabled={loading}
                />
              </div>
              {errors.email && <div className="form-error-msg">{errors.email}</div>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">
                Kata Sandi <span className="required">*</span>
              </label>
              <div className="auth-input-wrap has-toggle">
                <span className="auth-input-icon" aria-hidden="true">
                  <Lock size={17} />
                </span>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className={`form-control ${errors.password ? 'error' : ''}`}
                  placeholder="Masukkan kata sandi"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors({ ...errors, password: '' });
                  }}
                  disabled={loading}
                />
                <button
                  type="button"
                  className="auth-pw-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {errors.password && <div className="form-error-msg">{errors.password}</div>}
            </div>

            <button
              type="submit"
              className="btn btn-primary auth-submit-btn"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> Memproses Masuk...
                </>
              ) : (
                <>
                  Masuk ke Sistem <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <div className="auth-role-hint">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              Mahasiswa dan Admin petugas masuk dari halaman ini — sistem akan mengarahkan otomatis sesuai peran akun.
            </span>
          </div>

          <div className="auth-switch-footer">
            Belum punya akun mahasiswa?{' '}
            <Link to="/register">Daftar sekarang</Link>
          </div>
        </div>

        <aside className="auth-visual-panel" aria-label="Informasi SILAFAS Kampus">
          <img
            src={campusPhoto}
            alt="Gedung Kampus Universitas Persada Indonesia Y.A.I"
            className="auth-visual-photo"
          />
          <div className="auth-visual-scrim" aria-hidden="true" />

          <div className="auth-visual-top">
            <span className="auth-live-pill">
              <span className="auth-live-dot" />
              Layanan Online 24/7
            </span>
            <span className="auth-campus-tag">UPI Y.A.I</span>
          </div>

          <div className="auth-visual-bottom">
            <h2 className="auth-visual-title">
              Satu Portal untuk Kenyamanan Fasilitas Kampus
            </h2>
            <p className="auth-visual-desc">
              Dari AC ruang kelas, proyektor, hingga keluhan layanan akademik — kirim laporan terstruktur langsung ke petugas kampus.
            </p>

            <div className="auth-feature-pills">
              <div className="auth-feature-chip">
                <Camera size={16} aria-hidden="true" />
                <span>Unggah Foto Bukti</span>
              </div>
              <div className="auth-feature-chip">
                <MessageSquare size={16} aria-hidden="true" />
                <span>Keluhan Terarah</span>
              </div>
              <div className="auth-feature-chip">
                <Activity size={16} aria-hidden="true" />
                <span>Status Real-Time</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
