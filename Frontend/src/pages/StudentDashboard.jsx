import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { analytics } from '../services/analytics';
import {
  canManageReport,
  REPORT_RATINGS,
  REPORT_STATUSES,
  REPORT_TYPES,
  reportLocation,
} from '../services/reportLabels';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatCard } from '../components/common/StatCard';
import { Badge } from '../components/common/Badge';
import { ReportDetailModal } from '../components/reports/ReportDetailModal';
import { ManageComplaintModal } from '../components/reports/ManageComplaintModal';
import { UrgencyBadge } from '../components/reports/ReportUrgency';
import {
  FileText,
  Clock,
  Eye,
  Wrench,
  CheckCircle2,
  PlusCircle,
  Search,
  MapPin,
  Calendar,
  RefreshCw,
  ThumbsUp,
  AlertCircle,
  Bell,
} from 'lucide-react';

const NOTIF_SEEN_KEY = 'silafas_notif_seen_at';

export function StudentDashboard() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [typeFilter, setTypeFilter] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReport, setSelectedReport] = useState(null);
  const [complaintAction, setComplaintAction] = useState(null);
  const [seenAt] = useState(() => localStorage.getItem(NOTIF_SEEN_KEY) || '');

  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const fetchReports = useCallback(async () => {
    try {
      const res = await api.getMyReports();
      setReports(res.data || []);
    } catch (err) {
      showToast(err.message || 'Gagal memuat daftar laporan saya.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleReportSaved = (id, updated) => {
    setReports((current) => (updated ? current.map((item) => (item.id === id ? updated : item)) : current.filter((item) => item.id !== id)));
    setSelectedReport((current) => (current?.id === id ? updated : current));
    setComplaintAction(null);
  };

  const handleFeedbackSaved = (updated) => {
    setReports((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    setSelectedReport(updated);
  };

  // Stats
  const totalCount = reports.length;
  const diajukanCount = reports.filter((r) => r.status === 'Diajukan').length;
  const diverifikasiCount = reports.filter((r) => r.status === 'Diverifikasi').length;
  const diprosesCount = reports.filter((r) => r.status === 'Diproses').length;
  const selesaiCount = reports.filter((r) => r.status === 'Selesai').length;

  // Filtered reports
  const filteredReports = reports.filter((r) => {
    const matchesStatus = statusFilter === 'Semua' || r.status === statusFilter;
    const matchesType = typeFilter === 'Semua' || (r.type || 'facility') === typeFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      r.category?.toLowerCase().includes(q) ||
      r.gedung?.toLowerCase().includes(q) ||
      r.ruangan?.toLowerCase().includes(q) ||
      r.description?.toLowerCase().includes(q);
    return matchesStatus && matchesType && matchesSearch;
  });

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(dateString));
  };

  const isRecentlyUpdatedByAdmin = (report) => {
    if (!report.admin_updated_at) return false;
    if (!seenAt) return true;
    return new Date(report.admin_updated_at).getTime() > new Date(seenAt).getTime();
  };

  return (
    <div className="page-container">
      {/* Welcome Banner */}
      <div
        className="dashboard-hero-banner"
        style={{
          background: 'linear-gradient(135deg, var(--primary-700), #1e1b4b)',
          borderRadius: 'var(--radius-xl)',
          padding: '30px 32px',
          color: 'white',
          marginBottom: '28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '20px',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        <div>
          <span
            style={{
              fontSize: '0.8rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              background: 'rgba(255, 255, 255, 0.15)',
              padding: '4px 12px',
              borderRadius: 'var(--radius-full)',
              display: 'inline-block',
              marginBottom: '10px',
            }}
          >
            Portal Mahasiswa
          </span>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.2 }}>
            Halo, {user?.name || 'Mahasiswa'}!
          </h1>
          <p style={{ color: '#cbd5e1', fontSize: '0.95rem', marginTop: '6px', maxWidth: '600px' }}>
            Laporkan kendala kampus dan pantau tindak lanjutnya dari verifikasi hingga selesai.
          </p>
        </div>

        <button
          onClick={() => navigate('/reports/create')}
          className="btn"
          style={{
            background: '#ffffff',
            color: 'var(--primary-700)',
            padding: '12px 22px',
            fontWeight: 700,
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.2)',
          }}
        >
          <PlusCircle size={18} />
          <span>Buat Laporan Baru</span>
        </button>
      </div>

      {/* Stats Cards */}
      <div className="stat-grid">
        <StatCard label="Total Laporan" value={totalCount} icon={FileText} accentColor="#4f46e5" iconBg="#eef2ff" />
        <StatCard label="Menunggu Verifikasi" value={diajukanCount} icon={Clock} accentColor="#f59e0b" iconBg="#fffbeb" />
        <StatCard label="Diverifikasi" value={diverifikasiCount} icon={Eye} accentColor="#2563eb" iconBg="#eff6ff" />
        <StatCard label="Sedang Diproses" value={diprosesCount} icon={Wrench} accentColor="#7c3aed" iconBg="#f5f3ff" />
        <StatCard label="Selesai" value={selesaiCount} icon={CheckCircle2} accentColor="#10b981" iconBg="#ecfdf5" />
      </div>

      {/* Filters & Search */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div className="card-body" style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', flex: 1, minWidth: 'min(100%, 260px)' }}>
              {/* Search Box */}
              <div style={{ position: 'relative', flex: 1, minWidth: '200px' }}>
                <Search
                  size={18}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  type="text"
                  className="form-control"
                  style={{ paddingLeft: '38px', paddingRight: '14px' }}
                  aria-label="Cari laporan saya"
                  placeholder="Cari kategori, lokasi, atau isi laporan"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {/* Type Filter */}
              <select
                className="form-control"
                style={{ width: 'auto', minWidth: '165px' }}
                aria-label="Filter jenis laporan"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="Semua">Semua jenis</option>
                {Object.entries(REPORT_TYPES).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>

            {/* Status Filter Tabs */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {['Semua', ...Object.keys(REPORT_STATUSES)].map((status) => (
                <button
                  key={status}
                  className={`btn btn-sm ${statusFilter === status ? 'btn-primary' : 'btn-secondary'}`}
                  aria-pressed={statusFilter === status}
                  onClick={() => setStatusFilter(status)}
                >
                  {REPORT_STATUSES[status]?.label || status}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Reports List */}
      <div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)' }}>
            Riwayat Laporan Saya ({filteredReports.length})
          </h2>
          <button
            className="btn btn-secondary"
            onClick={() => {
              setLoading(true);
              fetchReports();
            }}
            disabled={loading}
          >
            <RefreshCw size={16} aria-hidden="true" className={loading ? 'animate-spin' : ''} /> Segarkan status
          </button>
        </div>

        {loading ? (
          <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
            <p role="status" style={{ color: 'var(--text-muted)' }}>Memuat laporan Anda...</p>
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '60px 24px' }}>
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: 'var(--bg-subtle)',
                color: 'var(--text-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
              }}
            >
              <FileText size={32} />
            </div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
              Tidak ada laporan ditemukan
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '20px' }}>
              {searchQuery || statusFilter !== 'Semua' || typeFilter !== 'Semua'
                ? 'Tidak ada laporan yang cocok dengan kriteria pencarian Anda.'
                : 'Anda belum pernah mengirimkan laporan kampus.'}
            </p>
            <button onClick={() => navigate('/reports/create')} className="btn btn-primary">
              <PlusCircle size={18} /> Buat Laporan Pertama
            </button>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))',
              gap: '20px',
            }}
          >
            {filteredReports.map((report) => {
              const location = reportLocation(report);
              const freshUpdate = isRecentlyUpdatedByAdmin(report);
              const ratingMeta = report.student_rating ? REPORT_RATINGS[report.student_rating] : null;

              return (
                <div
                  key={report.id}
                  className="card"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    transition: 'transform var(--transition-fast), box-shadow var(--transition-fast)',
                  }}
                >
                  {/* Photo Thumbnail */}
                  {report.photo_url && (
                    <div
                      style={{
                        height: '160px',
                        overflow: 'hidden',
                        position: 'relative',
                        background: '#1e293b',
                      }}
                    >
                      <img
                        src={report.photo_url}
                        alt={report.category}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      <div style={{ position: 'absolute', top: '12px', right: '12px' }}>
                        <Badge status={report.status} />
                      </div>
                      {freshUpdate && (
                        <span className="card-update-pill">
                          <Bell size={11} /> Baru diperbarui
                        </span>
                      )}
                    </div>
                  )}

                  <div className="card-body" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                    {!report.photo_url && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '8px', flexWrap: 'wrap' }}>
                        {freshUpdate ? (
                          <span className="inline-update-pill">
                            <Bell size={11} /> Baru diperbarui
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            {REPORT_TYPES[report.type || 'facility']}
                          </span>
                        )}
                        <Badge status={report.status} />
                      </div>
                    )}

                    {report.photo_url && <p className="report-form-help">{REPORT_TYPES[report.type || 'facility']}</p>}
                    {report.type === 'complaint' && <div className="report-urgency"><UrgencyBadge urgency={report.urgency} /></div>}

                    <h3
                      style={{
                        fontSize: '1.05rem',
                        fontWeight: 700,
                        color: 'var(--text-main)',
                        marginBottom: '8px',
                      }}
                    >
                      {report.category}
                    </h3>

                    {location && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '12px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        <MapPin size={15} color="var(--primary-600)" aria-hidden="true" />
                        <span>{location}</span>
                      </div>
                    )}

                    <p
                      style={{
                        fontSize: '0.88rem',
                        color: 'var(--text-main)',
                        lineHeight: 1.5,
                        marginBottom: '14px',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        flex: 1,
                      }}
                    >
                      {report.description}
                    </p>

                    {/* Completed report feedback prompt / rating badge */}
                    {report.status === 'Selesai' && (
                      <div style={{ marginBottom: '12px' }}>
                        {ratingMeta ? (
                          <span className={`rating-mini-pill ${ratingMeta.tone === 'success' ? 'rm-success' : 'rm-warn'}`}>
                            {ratingMeta.tone === 'success' ? <ThumbsUp size={12} /> : <AlertCircle size={12} />}
                            {ratingMeta.label}
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="rating-prompt-link"
                            onClick={() => setSelectedReport(report)}
                          >
                            Beri penilaian penyelesaian →
                          </button>
                        )}
                      </div>
                    )}

                    <div
                      style={{
                        borderTop: '1px solid var(--border-light)',
                        paddingTop: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: 'auto',
                      }}
                    >
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Calendar size={13} /> {formatDate(report.created_at)}
                      </span>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          analytics.capture('report_detail_viewed', {
                            scope: 'own',
                            status: report.status,
                            category: report.category,
                          });
                          setSelectedReport(report);
                        }}
                      >
                        <Eye size={14} /> Lihat Detail
                      </button>
                    </div>
                    {canManageReport(report) && (
                      <div className="complaint-actions">
                        <button className="btn btn-secondary btn-sm" onClick={() => setComplaintAction({ action: 'edit', report })}>
                          Edit
                        </button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setComplaintAction({ action: 'cancel', report })}>
                          Batalkan
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <ReportDetailModal
        isOpen={!!selectedReport}
        onClose={() => setSelectedReport(null)}
        report={selectedReport}
        allowFeedback
        onFeedbackSaved={handleFeedbackSaved}
      />

      {complaintAction && (
        <ManageComplaintModal
          {...complaintAction}
          onClose={() => setComplaintAction(null)}
          onSaved={handleReportSaved}
          onUnavailable={() => {
            setComplaintAction(null);
            fetchReports();
          }}
        />
      )}
    </div>
  );
}
