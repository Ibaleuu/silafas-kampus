import React, { useState } from 'react';
import { api } from '../services/api';
import { isSyntheticNimEmail } from '../services/reportLabels';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { User, Lock, ShieldCheck, GraduationCap, Eye, EyeOff, Loader2, Save, KeyRound } from 'lucide-react';

export function Profile() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [name, setName] = useState(user?.name || '');
  const [nim, setNim] = useState(user?.nim || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Nama lengkap tidak boleh kosong.', 'error');
      return;
    }
    const cleanNim = nim.replace(/\s+/g, '');
    if (!isAdmin && cleanNim && !/^\d{6,20}$/.test(cleanNim)) {
      showToast('NIM harus berupa angka 6 sampai 20 digit.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      const payload = isAdmin
        ? { name: name.trim() }
        : { name: name.trim(), nim: cleanNim || null };
      const res = await api.updateProfile(payload);
      updateUser(res.user);
      showToast(res.message || 'Profil berhasil diperbarui.', 'success');
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui profil.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');

    if (!currentPassword) {
      setPasswordError('Kata sandi saat ini wajib diisi.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await api.updatePassword({
        current_password: currentPassword,
        password: newPassword,
      });
      showToast(res.message || 'Kata sandi berhasil diperbarui.', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordError(err.message || 'Gagal memperbarui kata sandi.');
      showToast(err.message || 'Gagal memperbarui kata sandi.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="page-container" style={{ maxWidth: '880px' }}>
      <div className="admin-page-head">
        <div>
          <span className="admin-kicker">Pengaturan Akun</span>
          <h1 className="admin-page-title">Profil &amp; Keamanan</h1>
          <p className="admin-page-subtitle">
            Perbarui informasi nama akun atau ubah kata sandi Anda secara berkala.
          </p>
        </div>
      </div>

      <div className="profile-grid">
        {/* Profile Info Card */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <User size={18} color="var(--primary-600)" /> Informasi Akun
            </h2>
            <span className={`role-pill ${isAdmin ? 'role-pill-admin' : 'role-pill-mahasiswa'}`}>
              {isAdmin ? <ShieldCheck size={13} /> : <GraduationCap size={13} />}
              {isAdmin ? 'Admin' : 'Mahasiswa'}
            </span>
          </div>
          <form onSubmit={handleSaveProfile} className="card-body">
            <div className="form-group">
              <label className="form-label" htmlFor="profile-name">
                Nama Lengkap <span className="required">*</span>
              </label>
              <input
                id="profile-name"
                type="text"
                className="form-control"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={255}
                disabled={savingProfile}
              />
            </div>

            {!isAdmin && (
              <div className="form-group">
                <label className="form-label" htmlFor="profile-nim">
                  NIM (Nomor Induk Mahasiswa)
                </label>
                <input
                  id="profile-nim"
                  type="text"
                  inputMode="numeric"
                  className="form-control"
                  placeholder="Contoh: 2344190009"
                  value={nim}
                  onChange={(e) => setNim(e.target.value.replace(/[^\d]/g, ''))}
                  maxLength={20}
                  disabled={savingProfile}
                />
                <p className="report-form-help" style={{ marginTop: '6px' }}>
                  Setelah NIM disimpan, Anda dapat langsung masuk ke SILAFAS menggunakan NIM ini.
                </p>
              </div>
            )}

            {(isAdmin || (user?.email && !isSyntheticNimEmail(user.email))) && (
              <div className="form-group">
                <label className="form-label" htmlFor="profile-email">
                  {isAdmin ? 'Alamat Email Admin' : 'Alamat Email'}
                </label>
                <input
                  id="profile-email"
                  type="email"
                  className="form-control"
                  value={user?.email || ''}
                  disabled
                  style={{ background: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
                />
                {isAdmin && (
                  <p className="report-form-help" style={{ marginTop: '6px' }}>
                    Akun Admin menggunakan email untuk masuk ke sistem.
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={
                savingProfile ||
                (name.trim() === (user?.name || '') && (isAdmin || nim.trim() === (user?.nim || '')))
              }
            >
              {savingProfile ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Menyimpan...
                </>
              ) : (
                <>
                  <Save size={16} /> Simpan Profil
                </>
              )}
            </button>
          </form>
        </section>

        {/* Change Password Card */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <KeyRound size={18} color="var(--primary-600)" /> Ubah Kata Sandi
            </h2>
          </div>
          <form onSubmit={handleSavePassword} className="card-body">
            <div className="form-group">
              <label className="form-label" htmlFor="pw-current">
                Kata Sandi Saat Ini <span className="required">*</span>
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  id="pw-current"
                  type={showCurrent ? 'text' : 'password'}
                  className="form-control"
                  style={{ paddingRight: '42px' }}
                  placeholder="Masukkan kata sandi lama"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    setPasswordError('');
                  }}
                  disabled={savingPassword}
                />
                <button
                  type="button"
                  className="auth-pw-toggle"
                  onClick={() => setShowCurrent((p) => !p)}
                  aria-label={showCurrent ? 'Sembunyikan' : 'Lihat'}
                  tabIndex={-1}
                >
                  {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="pw-new">
                Kata Sandi Baru <span className="required">*</span>
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  id="pw-new"
                  type={showNew ? 'text' : 'password'}
                  className="form-control"
                  style={{ paddingRight: '42px' }}
                  placeholder="Minimal 8 karakter"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setPasswordError('');
                  }}
                  disabled={savingPassword}
                />
                <button
                  type="button"
                  className="auth-pw-toggle"
                  onClick={() => setShowNew((p) => !p)}
                  aria-label={showNew ? 'Sembunyikan' : 'Lihat'}
                  tabIndex={-1}
                >
                  {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="pw-confirm">
                Konfirmasi Kata Sandi Baru <span className="required">*</span>
              </label>
              <input
                id="pw-confirm"
                type={showNew ? 'text' : 'password'}
                className="form-control"
                placeholder="Ulangi kata sandi baru"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setPasswordError('');
                }}
                disabled={savingPassword}
              />
            </div>

            {passwordError && (
              <div className="form-error-msg" style={{ marginBottom: '12px' }}>
                {passwordError}
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={savingPassword}>
              {savingPassword ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Memperbarui...
                </>
              ) : (
                <>
                  <Lock size={16} /> Perbarui Kata Sandi
                </>
              )}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
