import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '../services/api';
import { analytics } from '../services/analytics';
import {
  BUILDINGS,
  PERIOD_FILTERS,
  REPORT_RATINGS,
  REPORT_STATUSES,
  REPORT_TYPES,
  formatUserIdentity,
  matchesPeriod,
  reportLocation,
} from '../services/reportLabels';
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
  Download,
  Printer,
  ThumbsUp,
  AlertCircle,
} from 'lucide-react';

function csvEscape(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/[",;]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export function AdminDashboard() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [buildingFilter, setBuildingFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [detailModalReport, setDetailModalReport] = useState(null);
  const [statusModalReport, setStatusModalReport] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkStatus, setBulkStatus] = useState('Selesai');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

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
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      showToast(res.message || `Laporan #${deleteTarget.id} berhasil dihapus.`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      showToast(err.message || 'Gagal menghapus laporan.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkStatus = async () => {
    if (selectedIds.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      const res = await api.bulkUpdateAdminReportsStatus(selectedIds, bulkStatus);
      setReports((prev) =>
        prev.map((r) => (selectedIds.includes(r.id) ? { ...r, status: bulkStatus } : r))
      );
      setSelectedIds([]);
      showToast(res.message || 'Status laporan terpilih berhasil diperbarui.', 'success');
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui status massal.', 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      const res = await api.bulkDeleteAdminReports(selectedIds);
      const removed = new Set(selectedIds);
      setReports((prev) => prev.filter((r) => !removed.has(r.id)));
      setSelectedIds([]);
      setConfirmBulkDelete(false);
      showToast(res.message || 'Laporan terpilih berhasil dihapus.', 'success');
    } catch (err) {
      showToast(err.message || 'Gagal menghapus laporan massal.', 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const buildingOptions = useMemo(() => {
    const set = new Set(BUILDINGS);
    reports.forEach((r) => {
      if (r.gedung) set.add(r.gedung);
    });
    return Array.from(set);
  }, [reports]);

  const filteredReports = reports.filter((r) => {
    const reportType = r.type || 'facility';
    const matchesType = !typeFilter || reportType === typeFilter;
    const matchesStatus = !statusFilter || r.status === statusFilter;
    const matchesBuilding = !buildingFilter || r.gedung === buildingFilter;
    const matchesTime = matchesPeriod(r.created_at, periodFilter);
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      r.category?.toLowerCase().includes(q) ||
      r.gedung?.toLowerCase().includes(q) ||
      r.ruangan?.toLowerCase().includes(q) ||
      r.description?.toLowerCase().includes(q) ||
      r.user?.name?.toLowerCase().includes(q) ||
      r.user?.nim?.toLowerCase().includes(q) ||
      r.user?.email?.toLowerCase().includes(q);
    return matchesType && matchesStatus && matchesBuilding && matchesTime && matchesSearch;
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

  const handleExportCsv = () => {
    if (filteredReports.length === 0) {
      showToast('Tidak ada data laporan untuk diekspor.', 'warning');
      return;
    }

    const headers = [
      'No',
      'ID',
      'Pelapor',
      'NIM / Email Pelapor',
      'Jenis',
      'Kategori',
      'Lokasi',
      'Deskripsi',
      'Urgensi',
      'Status',
      'Catatan Admin',
      'Penilaian Mahasiswa',
      'Umpan Balik Mahasiswa',
      'Waktu Masuk',
    ];

    const rows = filteredReports.map((r, i) => [
      i + 1,
      r.id,
      r.user?.name || 'Mahasiswa',
      formatUserIdentity(r.user),
      REPORT_TYPES[r.type || 'facility'],
      r.category,
      reportLocation(r) || '-',
      r.description,
      r.urgency || 'Sedang',
      REPORT_STATUSES[r.status]?.label || r.status,
      r.admin_note || '-',
      r.student_rating ? REPORT_RATINGS[r.student_rating]?.label || r.student_rating : '-',
      r.student_feedback || '-',
      formatDate(r.created_at),
    ]);

    // UTF-8 BOM ensures Indonesian text opens cleanly in Microsoft Excel
    const csv = '\uFEFF' + [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateSlug = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `rekap-laporan-silafas-${dateSlug}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Berhasil mengekspor ${filteredReports.length} laporan ke CSV/Excel.`, 'success');
  };

  const hasActiveFilter = statusFilter || buildingFilter || typeFilter || searchQuery || periodFilter !== 'all';
  const visibleIds = filteredReports.map((r) => r.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  return (
    <div className="page-container">
      {/* Header */}
      <div className="admin-page-head">
        <div>
          <span className="admin-kicker">Administrasi Kampus</span>
          <h1 className="admin-page-title">Data Laporan</h1>
          <p className="admin-page-subtitle">
            Tinjau laporan mahasiswa, perbarui status &amp; bukti perbaikan, ekspor rekap, atau hapus laporan lama.
          </p>
        </div>

        <div className="admin-head-actions no-print">
          <button type="button" onClick={handleExportCsv} className="btn btn-secondary" disabled={loading}>
            <Download size={15} />
            <span>Export Excel</span>
          </button>
          <button type="button" onClick={() => window.print()} className="btn btn-secondary">
            <Printer size={15} />
            <span>Cetak</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              fetchReports();
            }}
            disabled={loading}
            className="btn btn-primary"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="card no-print" style={{ marginBottom: '20px' }}>
        <div className="card-body" style={{ padding: '16px 20px' }}>
          <div className="admin-filters-grid-5">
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
                placeholder="Cari pelapor, NIM, kategori, atau isi"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <select
              className="form-control"
              aria-label="Filter periode"
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
            >
              {PERIOD_FILTERS.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>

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
          {hasActiveFilter && (
            <button
              type="button"
              className="btn btn-ghost btn-sm no-print"
              onClick={() => {
                setStatusFilter('');
                setBuildingFilter('');
                setTypeFilter('');
                setPeriodFilter('all');
                setSearchQuery('');
              }}
            >
              Reset Filter
            </button>
          )}
        </div>

        {/* Bulk Action Bar */}
        {selectedIds.length > 0 && (
          <div className="bulk-action-bar no-print">
            <span className="bulk-action-count">
              <strong>{selectedIds.length}</strong> laporan dipilih
            </span>
            <div className="bulk-action-controls">
              <select
                className="form-control bulk-status-select"
                aria-label="Pilih status massal"
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value)}
                disabled={bulkBusy}
              >
                {Object.entries(REPORT_STATUSES).map(([st, { label }]) => (
                  <option key={st} value={st}>{label}</option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleBulkStatus}
                disabled={bulkBusy}
              >
                {bulkBusy ? <Loader2 size={14} className="animate-spin" /> : <Edit size={14} />}
                Terapkan Status
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setConfirmBulkDelete(true)}
                disabled={bulkBusy}
              >
                <Trash2 size={14} /> Hapus Terpilih
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setSelectedIds([])}
                disabled={bulkBusy}
              >
                Batal
              </button>
            </div>
          </div>
        )}

        <div className="table-container">
          <table className="data-table admin-reports-table">
            <thead>
              <tr>
                <th className="no-print" style={{ width: '38px', textAlign: 'center' }}>
                  <input
                    type="checkbox"
                    aria-label="Pilih semua laporan yang tampil"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    disabled={filteredReports.length === 0}
                    style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: 'var(--primary-600)' }}
                  />
                </th>
                <th style={{ width: '46px' }}>No</th>
                <th>Pelapor</th>
                <th>Kategori</th>
                <th>Lokasi</th>
                <th>Status</th>
                <th>Waktu Masuk</th>
                <th className="no-print" style={{ textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    Memuat data laporan...
                  </td>
                </tr>
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
                    {reports.length === 0
                      ? 'Belum ada laporan mahasiswa yang masuk.'
                      : 'Tidak ada laporan yang sesuai dengan filter.'}
                  </td>
                </tr>
              ) : (
                filteredReports.map((report, index) => {
                  const ratingMeta = report.student_rating ? REPORT_RATINGS[report.student_rating] : null;
                  const isChecked = selectedIds.includes(report.id);
                  return (
                    <tr key={report.id} className={isChecked ? 'row-selected' : ''}>
                      <td className="no-print" style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          aria-label={`Pilih laporan ${index + 1}`}
                          checked={isChecked}
                          onChange={() => toggleSelectOne(report.id)}
                          style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: 'var(--primary-600)' }}
                        />
                      </td>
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
                              {formatUserIdentity(report.user)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: '0.87rem' }}>{report.category}</div>
                        <div className="report-form-help" style={{ fontSize: '0.78rem', marginBottom: '2px' }}>
                          {REPORT_TYPES[report.type || 'facility']}
                        </div>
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
                        {ratingMeta && (
                          <div style={{ marginTop: '6px' }}>
                            <span className={`rating-mini-pill ${ratingMeta.tone === 'success' ? 'rm-success' : 'rm-warn'}`}>
                              {ratingMeta.tone === 'success' ? <ThumbsUp size={11} /> : <AlertCircle size={11} />}
                              {ratingMeta.tone === 'success' ? 'Puas' : 'Belum Tuntas'}
                            </span>
                          </div>
                        )}
                      </td>
                      <td style={{ fontSize: '0.79rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {formatDate(report.created_at)}
                      </td>
                      <td className="no-print">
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ReportDetailModal
        isOpen={!!detailModalReport}
        onClose={() => setDetailModalReport(null)}
        report={detailModalReport}
      />

      <StatusChangeModal
        key={statusModalReport?.id}
        isOpen={!!statusModalReport}
        onClose={() => setStatusModalReport(null)}
        report={statusModalReport}
        onStatusUpdated={handleStatusUpdated}
      />

      {confirmBulkDelete && (
        <div className="modal-backdrop" onClick={() => !bulkBusy && setConfirmBulkDelete(false)}>
          <div className="modal-content" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--danger-600)' }}>
                <AlertTriangle size={20} /> Hapus {selectedIds.length} Laporan Terpilih
              </h3>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setConfirmBulkDelete(false)}
                disabled={bulkBusy}
                aria-label="Tutup dialog"
              >
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: '0.94rem', color: 'var(--text-main)', marginBottom: '10px' }}>
                Yakin ingin menghapus permanen <strong>{selectedIds.length} laporan</strong> yang dipilih?
              </p>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Seluruh data laporan beserta foto buktinya akan dihapus dari database dan tidak dapat dikembalikan.
              </p>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmBulkDelete(false)} disabled={bulkBusy}>
                Batal
              </button>
              <button type="button" className="btn btn-danger" onClick={handleBulkDelete} disabled={bulkBusy}>
                {bulkBusy ? (
                  <>
                    <Loader2 size={15} className="animate-spin" /> Menghapus...
                  </>
                ) : (
                  <>
                    <Trash2 size={15} /> Ya, Hapus Semua
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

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
