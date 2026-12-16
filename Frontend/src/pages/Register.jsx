import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  Building2,
  User,
  IdCard,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import campusPhoto from '../assets/gedung-kampus.png';
import './Login.css';

export function Register() {
  const [formData, setFormData] = useState({
    name: '',
    nim: '',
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
    const cleanNim = formData.nim.replace(/\s+/g, '');
    if (!cleanNim) {
      errs.nim = 'NIM wajib diisi.';
    } else if (!/^\d{6,20}$/.test(cleanNim)) {
      errs.nim = 'NIM harus berupa angka 6 sampai 20 digit (contoh: 2344190009).';
    }

    if (!formData.password) {
      errs.password = 'Kata sandi wajib diisi.';
    } else if (formData.password.length < 8) {
      errs.password = 'Kata sandi minimal 8 karakter.';
    }

    if (formData.password !== formData.password_confirmation) {
      errs.password_confirmation = 'Konfirmasi kata sandi tidak cocok.';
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
        name: formData.name.trim(),
        nim: formData.nim.replace(/\s+/g, ''),
        password: formData.password,
      });
      showToast(res.message || 'Pendaftaran berhasil! Silakan masuk menggunakan NIM Anda.', 'success');
      navigate('/login');
    } catch (err) {
      showToast(err.message || 'Registrasi gagal. Periksa kembali NIM Anda.', 'error');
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
              <label className="form-label" htmlFor="reg-nim">
                NIM (Nomor Induk Mahasiswa) <span className="required">*</span>
              </label>
              <div className="auth-input-wrap">
                <span className="auth-input-icon" aria-hidden="true">
                  <IdCard size={17} />
                </span>
                <input
                  id="reg-nim"
                  type="text"
                  inputMode="numeric"
                  autoComplete="username"
                  maxLength={20}
                  className={`form-control ${errors.nim ? 'error' : ''}`}
                  placeholder="Contoh: 2344190009"
                  value={formData.nim}
                  onChange={(e) => {
                    const digitsOnly = e.target.value.replace(/[^\d]/g, '');
                    setFormData({ ...formData, nim: digitsOnly });
                    if (errors.nim) setErrors({ ...errors, nim: '' });
                  }}
                  disabled={loading}
                />
              </div>
              {errors.nim && <div className="form-error-msg">{errors.nim}</div>}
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
