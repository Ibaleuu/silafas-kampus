import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '../services/api';
import { analytics } from '../services/analytics';
import { REPORT_STATUSES, REPORT_TYPES, reportLocation } from '../services/reportLabels';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/common/Badge';
import { UrgencyBadge } from '../components/reports/ReportUrgency';
import { ReportDetailModal } from '../components/reports/ReportDetailModal';
import { StatusChangeModal } from '../components/reports/StatusChangeModal';
import {
  Search,
  Eye,
  Edit,
  Trash2,
  RefreshCw,
  AlertTriangle,
  X,
  Loader2,
} from 'lucide-react';

const DEFAULT_BUILDINGS = [
  'Gedung A (Teknik)',
  'Gedung B (MIPA)',
  'Gedung C (Ekonomi & Bisnis)',
  'Gedung D (Ilmu Budaya)',
  'Gedung Lab Terpadu',
  'Gedung Rektorat',
  'Perpustakaan Pusat',
  'Auditorium Utama',
];

export function AdminDashboard() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [buildingFilter, setBuildingFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [detailModalReport, setDetailModalReport] = useState(null);
  const [statusModalReport, setStatusModalReport] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { showToast } = useToast();

  const fetchReports = useCallback(async () => {
    try {
      const res = await api.getAllReports();
      setReports(res.data || []);
    } catch (err) {
      showToast(err.message || 'Gagal memuat data laporan admin.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleStatusUpdated = (updatedReport) => {
    setReports((prev) => prev.map((r) => (r.id === updatedReport.id ? { ...r, ...updatedReport } : r)));
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.deleteAdminReport(deleteTarget.id);
      setReports((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      showToast(res.message || `Laporan #${deleteTarget.id} berhasil dihapus.`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      showToast(err.message || 'Gagal menghapus laporan.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const buildingOptions = useMemo(() => {
    const set = new Set(DEFAULT_BUILDINGS);
    reports.forEach((r) => {
      if (r.gedung) set.add(r.gedung);
    });
    return Array.from(set);
  }, [reports]);

  // Filtering
  const filteredReports = reports.filter((r) => {
    const reportType = r.type || 'facility';
    const matchesType = !typeFilter || reportType === typeFilter;
    const matchesStatus = !statusFilter || r.status === statusFilter;
    const matchesBuilding = !buildingFilter || r.gedung === buildingFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      r.category?.toLowerCase().includes(q) ||
      r.gedung?.toLowerCase().includes(q) ||
      r.ruangan?.toLowerCase().includes(q) ||
      r.description?.toLowerCase().includes(q) ||
      r.user?.name?.toLowerCase().includes(q) ||
      r.user?.email?.toLowerCase().includes(q);
    return matchesType && matchesStatus && matchesBuilding && matchesSearch;
  });

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateString));
  };

  return (
    <div className="page-container">
      {/* Header */}
      <div className="admin-page-head">
        <div>
          <span className="admin-kicker">Administrasi Kampus</span>
          <h1 className="admin-page-title">Data Laporan</h1>
          <p className="admin-page-subtitle">
            Tinjau laporan mahasiswa, perbarui status tindak lanjut, atau hapus laporan yang sudah tidak diperlukan.
          </p>
        </div>

        <div className="admin-head-actions">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              fetchReports();
            }}
            disabled={loading}
            className="btn btn-secondary"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="card-body" style={{ padding: '16px 20px' }}>
          <div className="admin-filters-grid">
            {/* Search */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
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
                aria-label="Cari laporan mahasiswa"
                placeholder="Cari pelapor, kategori, atau isi laporan"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <select
              className="form-control"
              aria-label="Filter jenis laporan"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                if (e.target.value === 'complaint') setBuildingFilter('');
              }}
            >
              <option value="">Semua jenis</option>
              {Object.entries(REPORT_TYPES).map(([type, label]) => (
                <option key={type} value={type}>{label}</option>
              ))}
            </select>

            <select
              className="form-control"
              aria-label="Filter status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Semua status</option>
              {Object.entries(REPORT_STATUSES).map(([st, { label }]) => (
                <option key={st} value={st}>
                  {label}
                </option>
              ))}
            </select>

            <select
              className="form-control"
              aria-label="Filter gedung"
              value={buildingFilter}
              onChange={(e) => setBuildingFilter(e.target.value)}
              disabled={typeFilter === 'complaint'}
            >
              <option value="">Semua gedung</option>
              {buildingOptions.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Reports Table Card */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Daftar Seluruh Laporan Mahasiswa ({filteredReports.length})</h2>
          {(statusFilter || buildingFilter || typeFilter || searchQuery) && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setStatusFilter('');
                setBuildingFilter('');
                setTypeFilter('');
                setSearchQuery('');
              }}
            >
              Reset Filter
            </button>
          )}
        </div>

        <div className="table-container">
          <table className="data-table admin-reports-table">
            <thead>
              <tr>
                <th style={{ width: '54px' }}>No</th>
                <th>Pelapor</th>
                <th>Kategori</th>
                <th>Lokasi</th>
                <th>Status</th>
                <th>Waktu Masuk</th>
                <th style={{ textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    Memuat data laporan...
                  </td>
                </tr>
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
                    {reports.length === 0
                      ? 'Belum ada laporan mahasiswa yang masuk.'
                      : 'Tidak ada laporan yang sesuai dengan filter.'}
                  </td>
                </tr>
              ) : (
                filteredReports.map((report, index) => (
                  <tr key={report.id}>
                    <td style={{ fontWeight: 700, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {index + 1}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '150px' }}>
                        <div
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            background: 'var(--primary-100)',
                            color: 'var(--primary-700)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            flexShrink: 0,
                          }}
                        >
                          {report.user?.name ? report.user.name.charAt(0).toUpperCase() : 'M'}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{report.user?.name || 'Mahasiswa'}</div>
                          <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                            {report.user?.email || '-'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: '0.87rem' }}>{report.category}</div>
                      <div className="report-form-help" style={{ fontSize: '0.78rem', marginBottom: '2px' }}>{REPORT_TYPES[report.type || 'facility']}</div>
                      <div
                        style={{
                          fontSize: '0.76rem',
                          color: 'var(--text-muted)',
                          maxWidth: '175px',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {report.description}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.84rem', maxWidth: '140px' }}>
                      {reportLocation(report) || '—'}
                    </td>
                    <td>
                      <Badge status={report.status} />
                      {report.type === 'complaint' && (
                        <div className="report-urgency">
                          <UrgencyBadge urgency={report.urgency} />
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: '0.79rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {formatDate(report.created_at)}
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm admin-action-btn"
                          onClick={() => {
                            analytics.capture('report_detail_viewed', {
                              scope: 'admin',
                              status: report.status,
                              category: report.category,
                            });
                            setDetailModalReport(report);
                          }}
                          title="Lihat detail laporan"
                        >
                          <Eye size={13} /> Detail
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm admin-action-btn"
                          onClick={() => setDeleteTarget(report)}
                          title="Hapus laporan"
                        >
                          <Trash2 size={13} /> Hapus
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm admin-action-btn"
                          onClick={() => setStatusModalReport(report)}
                          title="Ubah status laporan"
                        >
                          <Edit size={13} /> Status
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Report Detail Modal */}
      <ReportDetailModal
        isOpen={!!detailModalReport}
        onClose={() => setDetailModalReport(null)}
        report={detailModalReport}
      />

      {/* Change Status Modal */}
      <StatusChangeModal
        key={statusModalReport?.id}
        isOpen={!!statusModalReport}
        onClose={() => setStatusModalReport(null)}
        report={statusModalReport}
        onStatusUpdated={handleStatusUpdated}
      />

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="modal-backdrop" onClick={() => !deleting && setDeleteTarget(null)}>
          <div className="modal-content" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--danger-600)' }}>
                <AlertTriangle size={20} /> Hapus Laporan #{deleteTarget.id}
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
                Yakin ingin menghapus laporan <strong>{deleteTarget.category}</strong> dari{' '}
                <strong>{deleteTarget.user?.name || 'Mahasiswa'}</strong>?
              </p>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Data laporan beserta foto bukti (jika ada) akan dihapus permanen dari database dan tidak dapat dikembalikan.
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
                    <Trash2 size={15} /> Ya, Hapus Permanen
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
