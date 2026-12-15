import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import { analytics } from '../services/analytics';
import { REPORT_STATUSES, REPORT_TYPES, reportLocation } from '../services/reportLabels';
import { useToast } from '../context/ToastContext';
import { StatCard } from '../components/common/StatCard';
import { Badge } from '../components/common/Badge';
import { UrgencyBadge } from '../components/reports/ReportUrgency';
import { ReportDetailModal } from '../components/reports/ReportDetailModal';
import { StatusChangeModal } from '../components/reports/StatusChangeModal';
import {
  FileText,
  Clock,
  Wrench,
  CheckCircle2,
  Search,
  Eye,
  Edit,
  RefreshCw,
} from 'lucide-react';

const BUILDINGS = [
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

  // Stats computation
  const totalCount = reports.length;
  const diajukanCount = reports.filter((r) => r.status === 'Diajukan').length;
  const diverifikasiCount = reports.filter((r) => r.status === 'Diverifikasi').length;
  const diprosesCount = reports.filter((r) => r.status === 'Diproses').length;
  const selesaiCount = reports.filter((r) => r.status === 'Selesai').length;

  // Search filter
  const searchLower = searchQuery.trim().toLowerCase();
  const filteredReports = reports.filter((r) => {
    const type = r.type || 'facility';
    if (typeFilter && typeFilter !== type) return false;
    if (statusFilter && statusFilter !== r.status) return false;
    if (buildingFilter && buildingFilter !== r.gedung) return false;

    const matchCategory = r.category?.toLowerCase().includes(searchLower);
    const matchLocation = reportLocation(r).toLowerCase().includes(searchLower);
    const matchReporter = r.user?.name?.toLowerCase().includes(searchLower) || r.user?.email?.toLowerCase().includes(searchLower);
    const matchDesc = r.description?.toLowerCase().includes(searchLower);
    return matchCategory || matchLocation || matchReporter || matchDesc;
  });

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="page-container">
      {/* Header Banner */}
      <div
        className="dashboard-hero-banner"
        style={{
          background: 'linear-gradient(135deg, #1e293b, #0f172a)',
          borderRadius: 'var(--radius-xl)',
          padding: '28px 32px',
          color: 'white',
          marginBottom: '28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '20px',
          border: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              background: 'rgba(244, 63, 94, 0.2)',
              color: '#fb7185',
              padding: '4px 12px',
              borderRadius: 'var(--radius-full)',
              display: 'inline-block',
              marginBottom: '10px',
            }}
          >
            Panel Administrator
          </span>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.2 }}>
            Pengelolaan Laporan Kampus
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.92rem', marginTop: '6px' }}>
            Tinjau laporan mahasiswa dan perbarui status tindak lanjutnya.
          </p>
        </div>

        <button
          onClick={() => {
            setLoading(true);
            fetchReports();
          }}
          disabled={loading}
          className="btn btn-secondary"
          style={{ background: 'rgba(255, 255, 255, 0.1)', color: 'white', borderColor: 'rgba(255, 255, 255, 0.2)' }}
        >
          <RefreshCw size={16} /> Segarkan Data
        </button>
      </div>

      {/* Stats Grid */}
      <div className="stat-grid">
        <StatCard
          label="Total Aduan Masuk"
          value={totalCount}
          icon={FileText}
          accentColor="#4f46e5"
          iconBg="#eef2ff"
        />
        <StatCard
          label="Menunggu Verifikasi"
          value={diajukanCount}
          icon={Clock}
          accentColor="#f59e0b"
          iconBg="#fffbeb"
        />
        <StatCard
          label="Diverifikasi"
          value={diverifikasiCount}
          icon={Eye}
          accentColor="#2563eb"
          iconBg="#eff6ff"
        />
        <StatCard
          label="Sedang Diproses"
          value={diprosesCount}
          icon={Wrench}
          accentColor="#8b5cf6"
          iconBg="#f5f3ff"
        />
        <StatCard
          label="Selesai"
          value={selesaiCount}
          icon={CheckCircle2}
          accentColor="#10b981"
          iconBg="#ecfdf5"
        />
      </div>

      {/* Filter and Search Bar */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div className="card-body" style={{ padding: '16px 20px' }}>
          <div className="admin-filters-grid">
            {/* Search */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search
                size={18}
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

            {/* Filter Status */}
            <div>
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
            </div>

            {/* Filter Building */}
            <div>
              <select
                className="form-control"
                aria-label="Filter gedung"
                value={buildingFilter}
                onChange={(e) => setBuildingFilter(e.target.value)}
                disabled={typeFilter === 'complaint'}
              >
                <option value="">Semua gedung</option>
                {BUILDINGS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Reports Table Card */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Daftar Seluruh Laporan Mahasiswa ({filteredReports.length})</h2>
          {(statusFilter || buildingFilter || typeFilter || searchQuery) && (
            <button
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
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Pelapor</th>
                <th>Kategori</th>
                <th>Lokasi</th>
                <th>Status</th>
                <th>Waktu Masuk</th>
                <th style={{ textAlign: 'center' }}>Aksi</th>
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
                    Tidak ada laporan yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filteredReports.map((report) => (
                  <tr key={report.id}>
                    <td style={{ fontWeight: 700, color: 'var(--text-muted)' }}>#{report.id}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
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
                          }}
                        >
                          {report.user?.name ? report.user.name.charAt(0).toUpperCase() : 'M'}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600 }}>{report.user?.name || 'Mahasiswa'}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {report.user?.email || '-'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{report.category}</div>
                      <div className="report-form-help">{REPORT_TYPES[report.type || 'facility']}</div>
                      <div
                        style={{
                          fontSize: '0.78rem',
                          color: 'var(--text-muted)',
                          maxWidth: '220px',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {report.description}
                      </div>
                    </td>
                    <td>
                      {reportLocation(report) || '—'}
                    </td>
                    <td>
                      <Badge status={report.status} />
                      {report.type === 'complaint' && <div className="report-urgency"><UrgencyBadge urgency={report.urgency} /></div>}
                    </td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {formatDate(report.created_at)}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                        <button
                          className="btn btn-secondary btn-sm"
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
                          <Eye size={14} /> Detail
                        </button>
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => setStatusModalReport(report)}
                          title="Ubah Status Laporan"
                        >
                          <Edit size={14} /> Ubah Status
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
    </div>
  );
}
