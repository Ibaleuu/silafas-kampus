import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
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
} from 'lucide-react';

export function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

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
            Kelola akun mahasiswa dan pantau aktivitas akses sistem.
          </p>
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
                placeholder="Cari nama atau email pengguna"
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
                  return (
                    <tr key={account.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: '200px' }}>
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
                              {account.email}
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
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => setDeleteTarget(account)}
                            title="Hapus akun pengguna"
                          >
                            <Trash2 size={14} /> Hapus
                          </button>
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
                Yakin ingin menghapus akun <strong>{deleteTarget.name}</strong> ({deleteTarget.email})?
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
