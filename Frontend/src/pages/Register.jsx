import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  Building2,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  Camera,
  MessageSquare,
  Activity,
} from 'lucide-react';
import campusPhoto from '../assets/gedung-kampus.png';
import './Login.css';

export function Register() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    api.warmUp();
  }, []);

  const validate = () => {
    const errs = {};
    if (!formData.name.trim()) errs.name = 'Nama lengkap wajib diisi.';
    if (!formData.email.trim()) {
      errs.email = 'Email wajib diisi.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errs.email = 'Format email tidak valid.';
    }

    if (!formData.password) {
      errs.password = 'Password wajib diisi.';
    } else if (formData.password.length < 8) {
      errs.password = 'Password minimal 8 karakter.';
    }

    if (formData.password !== formData.password_confirmation) {
      errs.password_confirmation = 'Konfirmasi password tidak cocok.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      const res = await api.register({
        name: formData.name,
        email: formData.email,
        password: formData.password,
      });
      showToast(res.message || 'Pendaftaran berhasil! Silakan masuk dengan akun baru Anda.', 'success');
      navigate('/login');
    } catch (err) {
      showToast(err.message || 'Registrasi gagal. Coba gunakan email lain.', 'error');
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
              <div className="auth-brand-sub">Registrasi Mahasiswa</div>
            </div>
          </div>

          <h1 className="auth-heading">Buat Akun Mahasiswa</h1>
          <p className="auth-lead">
            Daftar gratis dalam hitungan detik untuk mulai mengirim laporan fasilitas &amp; keluhan kampus.
          </p>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-name">
                Nama Lengkap <span className="required">*</span>
              </label>
              <div className="auth-input-wrap">
                <span className="auth-input-icon" aria-hidden="true">
                  <User size={17} />
                </span>
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  className={`form-control ${errors.name ? 'error' : ''}`}
                  placeholder="Contoh: Ahmad Fauzan"
                  value={formData.name}
                  onChange={(e) => {
                    setFormData({ ...formData, name: e.target.value });
                    if (errors.name) setErrors({ ...errors, name: '' });
                  }}
                  disabled={loading}
                />
              </div>
              {errors.name && <div className="form-error-msg">{errors.name}</div>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-email">
                Alamat Email <span className="required">*</span>
              </label>
              <div className="auth-input-wrap">
                <span className="auth-input-icon" aria-hidden="true">
                  <Mail size={17} />
                </span>
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  className={`form-control ${errors.email ? 'error' : ''}`}
                  placeholder="fauzan@student.kampus.ac.id"
                  value={formData.email}
                  onChange={(e) => {
                    setFormData({ ...formData, email: e.target.value });
                    if (errors.email) setErrors({ ...errors, email: '' });
                  }}
                  disabled={loading}
                />
              </div>
              {errors.email && <div className="form-error-msg">{errors.email}</div>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-password">
                Kata Sandi <span className="required">*</span>
              </label>
              <div className="auth-input-wrap has-toggle">
                <span className="auth-input-icon" aria-hidden="true">
                  <Lock size={17} />
                </span>
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  className={`form-control ${errors.password ? 'error' : ''}`}
                  placeholder="Minimal 8 karakter"
                  value={formData.password}
                  onChange={(e) => {
                    setFormData({ ...formData, password: e.target.value });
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

            <div className="form-group">
              <label className="form-label" htmlFor="reg-confirm">
                Konfirmasi Kata Sandi <span className="required">*</span>
              </label>
              <div className="auth-input-wrap has-toggle">
                <span className="auth-input-icon" aria-hidden="true">
                  <Lock size={17} />
                </span>
                <input
                  id="reg-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  className={`form-control ${errors.password_confirmation ? 'error' : ''}`}
                  placeholder="Ulangi kata sandi"
                  value={formData.password_confirmation}
                  onChange={(e) => {
                    setFormData({ ...formData, password_confirmation: e.target.value });
                    if (errors.password_confirmation) setErrors({ ...errors, password_confirmation: '' });
                  }}
                  disabled={loading}
                />
                <button
                  type="button"
                  className="auth-pw-toggle"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={showConfirm ? 'Sembunyikan konfirmasi kata sandi' : 'Lihat konfirmasi kata sandi'}
                  tabIndex={-1}
                >
                  {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {errors.password_confirmation && (
                <div className="form-error-msg">{errors.password_confirmation}</div>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary auth-submit-btn"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> Mendaftarkan...
                </>
              ) : (
                <>
                  Daftar Sekarang <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <div className="auth-switch-footer">
            Sudah punya akun?{' '}
            <Link to="/login">Masuk ke Akun</Link>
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
              Pendaftaran Terbuka
            </span>
            <span className="auth-campus-tag">UPI Y.A.I</span>
          </div>

          <div className="auth-visual-bottom">
            <h2 className="auth-visual-title">
              Suara Mahasiswa, Fasilitas Lebih Terjaga
            </h2>
            <p className="auth-visual-desc">
              Setiap laporan tercatat rapi dengan riwayat status transparan dari Diajukan, Diverifikasi, Diproses, hingga Selesai.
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
