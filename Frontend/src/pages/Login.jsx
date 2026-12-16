import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import {
  Building2,
  ArrowLeft,
  ArrowRight,
  Loader2,
  IdCard,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import campusPhoto from '../assets/gedung-kampus.png';
import './Login.css';

export function Login() {
  const [identifier, setIdentifier] = useState('');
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
    if (!identifier.trim()) {
      errs.identifier = 'NIM atau Email wajib diisi.';
    }

    if (!password) {
      errs.password = 'Kata sandi wajib diisi.';
    } else if (password.length < 6) {
      errs.password = 'Kata sandi minimal 6 karakter.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      const user = await login(identifier.trim(), password);
      showToast(`Selamat datang kembali, ${user.name}!`, 'success');
      if (user.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      showToast(err.message || 'NIM / Email atau kata sandi salah.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-form-panel">
          <Link to="/" className="auth-back-link">
            <ArrowLeft size={14} /> Kembali ke Beranda
          </Link>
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
              <label className="form-label" htmlFor="login-identifier">
                NIM / Email <span className="required">*</span>
              </label>
              <div className="auth-input-wrap">
                <span className="auth-input-icon" aria-hidden="true">
                  <IdCard size={17} />
                </span>
                <input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  className={`form-control ${errors.identifier ? 'error' : ''}`}
                  placeholder="Contoh: 2344190009 atau email admin"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    if (errors.identifier) setErrors({ ...errors, identifier: '' });
                  }}
                  disabled={loading}
                />
              </div>
              {errors.identifier && <div className="form-error-msg">{errors.identifier}</div>}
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
              Mahasiswa masuk menggunakan <strong>NIM</strong> (atau email terdaftar), sedangkan petugas Admin masuk menggunakan email admin.
            </span>
          </div>

          <div className="auth-switch-footer">
            Belum punya akun mahasiswa?{' '}
            <Link to="/register">Daftar sekarang</Link>
          </div>
        </div>

        <aside className="auth-visual-panel" aria-label="Gedung Kampus UPI Y.A.I">
          <img
            src={campusPhoto}
            alt="Gedung Kampus Universitas Persada Indonesia Y.A.I"
            className="auth-visual-photo"
          />
        </aside>
      </div>
    </main>
  );
}
