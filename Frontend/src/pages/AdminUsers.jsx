import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import { formatUserIdentity } from '../services/reportLabels';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Users,
  Search,
  RefreshCw,
  Trash2,
  ShieldCheck,
  GraduationCap,
  AlertTriangle,
  X,
  Loader2,
  UserPlus,
  ArrowLeftRight,
  KeyRound,
  Copy,
  Wand2,
} from 'lucide-react';

function generateTempPassword() {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `Silafas@${digits}`;
}

export function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [updatingRoleId, setUpdatingRoleId] = useState(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', nim: '', email: '', password: '', role: 'admin' });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const [resetTarget, setResetTarget] = useState(null);
  const [tempPassword, setTempPassword] = useState('');
  const [resettingPw, setResettingPw] = useState(false);
  const [resetError, setResetError] = useState('');

  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const fetchUsers = useCallback(async () => {
    try {
      const res = await api.getAdminUsers();
      setUsers(res.data || []);
    } catch (err) {
      showToast(err.message || 'Gagal memuat daftar akun pengguna.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreateError('');
    const isMhs = newUser.role === 'mahasiswa';
    const cleanNim = newUser.nim.replace(/\s+/g, '');

    if (!newUser.name.trim()) {
      setCreateError('Nama lengkap wajib diisi.');
      return;
    }
    if (isMhs) {
      if (!/^\d{6,20}$/.test(cleanNim)) {
        setCreateError('NIM harus berupa angka 6 sampai 20 digit (contoh: 2344190009).');
        return;
      }
    } else if (!newUser.email.trim()) {
      setCreateError('Email admin wajib diisi.');
      return;
    }
    if (newUser.password.length < 8) {
      setCreateError('Kata sandi minimal 8 karakter.');
      return;
    }
    setCreating(true);
    try {
      const res = await api.createAdminUser({
        name: newUser.name.trim(),
        ...(isMhs ? { nim: cleanNim } : { email: newUser.email.trim() }),
        password: newUser.password,
        role: newUser.role,
      });
      setUsers((prev) => [res.data, ...prev]);
      showToast(res.message || 'Akun berhasil ditambahkan.', 'success');
      setShowCreateModal(false);
      setNewUser({ name: '', nim: '', email: '', password: '', role: 'admin' });
    } catch (err) {
      setCreateError(err.message || 'Gagal membuat akun baru.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleRole = async (account) => {
    const nextRole = account.role === 'admin' ? 'mahasiswa' : 'admin';
    setUpdatingRoleId(account.id);
    try {
      const res = await api.updateAdminUserRole(account.id, nextRole);
      setUsers((prev) => prev.map((u) => (u.id === account.id ? { ...u, role: res.data.role } : u)));
      showToast(res.message || 'Peran akun berhasil diubah.', 'success');
    } catch (err) {
      showToast(err.message || 'Gagal mengubah peran akun.', 'error');
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const openResetModal = (account) => {
    setResetTarget(account);
    setTempPassword(generateTempPassword());
    setResetError('');
  };

  const handleConfirmResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (tempPassword.length < 8) {
      setResetError('Kata sandi sementara minimal 8 karakter.');
      return;
    }
    setResettingPw(true);
    setResetError('');
    try {
      const res = await api.resetAdminUserPassword(resetTarget.id, tempPassword);
      showToast(res.message || 'Kata sandi berhasil direset.', 'success');
      setResetTarget(null);
      setTempPassword('');
    } catch (err) {
      setResetError(err.message || 'Gagal mereset kata sandi.');
    } finally {
      setResettingPw(false);
    }
  };

  const handleCopyTempPassword = async () => {
    try {
      await navigator.clipboard.writeText(tempPassword);
      showToast('Sandi sementara disalin ke clipboard.', 'info');
    } catch {
      showToast('Gagal menyalin otomatis, silakan salin manual.', 'warning');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.deleteAdminUser(deleteTarget.id);
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
      showToast(res.message || 'Akun pengguna berhasil dihapus.', 'success');
      setDeleteTarget(null);
    } catch (err) {
      showToast(err.message || 'Gagal menghapus akun pengguna.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name?.toLowerCase().includes(q) ||
      u.nim?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q)
    );
  });

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(dateString));
  };

  return (
    <div className="page-container">
      {/* Header */}
      <div className="admin-page-head">
        <div>
          <span className="admin-kicker">Administrasi Kampus</span>
          <h1 className="admin-page-title">Pengguna</h1>
          <p className="admin-page-subtitle">
            Kelola akun mahasiswa &amp; petugas admin, tambah admin baru, atau ubah peran pengguna.
          </p>
        </div>

        <div className="admin-head-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setCreateError('');
              setShowCreateModal(true);
            }}
          >
            <UserPlus size={15} />
            <span>Tambah Akun</span>
          </button>
        </div>
      </div>

      {/* Users Card */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Daftar akun</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              {users.length} akun terdaftar di sistem.
            </p>
          </div>
          <Users size={20} color="var(--text-muted)" aria-hidden="true" />
        </div>

        <div className="card-body" style={{ borderBottom: '1px solid var(--border-light)', padding: '16px 24px' }}>
          <div className="admin-users-toolbar">
            <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
              <Search
                size={17}
                style={{
                  position: 'absolute',
                  left: '14px',
                  color: 'var(--text-muted)',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="text"
                className="form-control"
                style={{ paddingLeft: '40px' }}
                aria-label="Cari pengguna"
                placeholder="Cari nama, NIM, atau email pengguna"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setLoading(true);
                fetchUsers();
              }}
              disabled={loading}
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              <span>Segarkan</span>
            </button>
          </div>
        </div>

        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Pengguna</th>
                <th>Peran</th>
                <th>Total Laporan</th>
                <th>Terdaftar</th>
                <th style={{ textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    Memuat daftar akun...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '44px', color: 'var(--text-muted)' }}>
                    {users.length === 0
                      ? 'Belum ada akun pengguna.'
                      : 'Tidak ada akun yang cocok dengan pencarian.'}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((account) => {
                  const isSelf = account.id === currentUser?.id;
                  const isAdminRole = account.role === 'admin';
                  const isUpdating = updatingRoleId === account.id;
                  return (
                    <tr key={account.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: '190px' }}>
                          <div
                            style={{
                              width: '34px',
                              height: '34px',
                              borderRadius: '50%',
                              background: isAdminRole ? '#ffe4e6' : 'var(--primary-100)',
                              color: isAdminRole ? '#be123c' : 'var(--primary-700)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '0.84rem',
                              fontWeight: 700,
                              flexShrink: 0,
                            }}
                          >
                            {account.name ? account.name.charAt(0).toUpperCase() : 'U'}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                              {account.name}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                              {formatUserIdentity(account)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`role-pill ${isAdminRole ? 'role-pill-admin' : 'role-pill-mahasiswa'}`}>
                          {isAdminRole ? <ShieldCheck size={13} /> : <GraduationCap size={13} />}
                          {isAdminRole ? 'Admin' : 'Mahasiswa'}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                          {account.reports_count ?? 0}
                        </span>{' '}
                        <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>laporan</span>
                      </td>
                      <td style={{ fontSize: '0.84rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {formatDate(account.created_at)}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {isSelf ? (
                          <span className="self-account-tag">Akun Aktif</span>
                        ) : (
                          <div className="admin-row-actions">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm admin-action-btn"
                              onClick={() => openResetModal(account)}
                              title="Reset kata sandi pengguna ini"
                            >
                              <KeyRound size={13} /> Reset Sandi
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm admin-action-btn"
                              disabled={isUpdating}
                              onClick={() => handleToggleRole(account)}
                              title={`Ubah peran menjadi ${isAdminRole ? 'Mahasiswa' : 'Admin'}`}
                            >
                              {isUpdating ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                <ArrowLeftRight size={13} />
                              )}
                              {isAdminRole ? 'Mahasiswa' : 'Admin'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm admin-action-btn"
                              onClick={() => setDeleteTarget(account)}
                              title="Hapus akun pengguna"
                            >
                              <Trash2 size={13} /> Hapus
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create User Modal */}
      {showCreateModal && (
        <div className="modal-backdrop" onClick={() => !creating && setShowCreateModal(false)}>
          <div className="modal-content" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <UserPlus size={20} color="var(--primary-600)" /> Tambah Akun Baru
              </h3>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setShowCreateModal(false)}
                disabled={creating}
                aria-label="Tutup dialog"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateUser}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label" htmlFor="new-user-role">Peran Akun</label>
                  <select
                    id="new-user-role"
                    className="form-control"
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                    disabled={creating}
                  >
                    <option value="admin">Admin (Petugas Kampus)</option>
                    <option value="mahasiswa">Mahasiswa (Pakai NIM)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="new-user-name">Nama Lengkap <span className="required">*</span></label>
                  <input
                    id="new-user-name"
                    type="text"
                    className="form-control"
                    placeholder={newUser.role === 'mahasiswa' ? 'Contoh: Muhammad Iqbal' : 'Contoh: Petugas Sarpras'}
                    value={newUser.name}
                    onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                    disabled={creating}
                  />
                </div>
                {newUser.role === 'mahasiswa' ? (
                  <div className="form-group">
                    <label className="form-label" htmlFor="new-user-nim">NIM <span className="required">*</span></label>
                    <input
                      id="new-user-nim"
                      type="text"
                      inputMode="numeric"
                      maxLength={20}
                      className="form-control"
                      placeholder="Contoh: 2344190009"
                      value={newUser.nim}
                      onChange={(e) => setNewUser({ ...newUser, nim: e.target.value.replace(/[^\d]/g, '') })}
                      disabled={creating}
                    />
                  </div>
                ) : (
                  <div className="form-group">
                    <label className="form-label" htmlFor="new-user-email">Alamat Email Admin <span className="required">*</span></label>
                    <input
                      id="new-user-email"
                      type="email"
                      className="form-control"
                      placeholder="petugas@silafas.ac.id"
                      value={newUser.email}
                      onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                      disabled={creating}
                    />
                  </div>
                )}
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="new-user-pw">Kata Sandi <span className="required">*</span></label>
                  <input
                    id="new-user-pw"
                    type="password"
                    className="form-control"
                    placeholder="Minimal 8 karakter"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    disabled={creating}
                  />
                </div>
                {createError && <p className="form-error-msg" style={{ marginTop: '10px' }}>{createError}</p>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateModal(false)} disabled={creating}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> Menyimpan...
                    </>
                  ) : (
                    'Buat Akun'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="modal-backdrop" onClick={() => !resettingPw && setResetTarget(null)}>
          <div className="modal-content" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <KeyRound size={20} color="var(--primary-600)" /> Reset Kata Sandi
              </h3>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setResetTarget(null)}
                disabled={resettingPw}
                aria-label="Tutup dialog"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleConfirmResetPassword}>
              <div className="modal-body">
                <p style={{ fontSize: '0.9rem', color: 'var(--text-main)', marginBottom: '14px' }}>
                  Atur kata sandi sementara untuk <strong>{resetTarget.name}</strong> ({formatUserIdentity(resetTarget)}).
                </p>
                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <label className="form-label" htmlFor="reset-temp-pw">Kata Sandi Baru (Minimal 8 karakter)</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      id="reset-temp-pw"
                      type="text"
                      className="form-control"
                      value={tempPassword}
                      onChange={(e) => {
                        setTempPassword(e.target.value);
                        setResetError('');
                      }}
                      disabled={resettingPw}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleCopyTempPassword}
                      title="Salin sandi sementara"
                      disabled={resettingPw || !tempPassword}
                    >
                      <Copy size={15} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setTempPassword(generateTempPassword())}
                      title="Buat sandi acak baru"
                      disabled={resettingPw}
                    >
                      <Wand2 size={15} />
                    </button>
                  </div>
                </div>
                <p className="report-form-help">
                  Salin sandi ini lalu kirimkan ke pengguna. Setelah masuk, pengguna dapat mengubah sandinya di menu Profil &amp; Sandi.
                </p>
                {resetError && <p className="form-error-msg" style={{ marginTop: '8px' }}>{resetError}</p>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setResetTarget(null)} disabled={resettingPw}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={resettingPw}>
                  {resettingPw ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> Mereset...
                    </>
                  ) : (
                    'Simpan Sandi Baru'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete User Confirmation Modal */}
      {deleteTarget && (
        <div className="modal-backdrop" onClick={() => !deleting && setDeleteTarget(null)}>
          <div className="modal-content" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--danger-600)' }}>
                <AlertTriangle size={20} /> Hapus Akun Pengguna
              </h3>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                aria-label="Tutup dialog"
              >
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: '0.94rem', color: 'var(--text-main)', marginBottom: '12px' }}>
                Yakin ingin menghapus akun <strong>{deleteTarget.name}</strong> ({formatUserIdentity(deleteTarget)})?
              </p>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Seluruh laporan yang dibuat oleh akun ini ({deleteTarget.reports_count ?? 0} laporan) juga akan ikut terhapus permanen.
              </p>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? (
                  <>
                    <Loader2 size={15} className="animate-spin" /> Menghapus...
                  </>
                ) : (
                  <>
                    <Trash2 size={15} /> Ya, Hapus Akun
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
