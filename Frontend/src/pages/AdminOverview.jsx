import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { RefreshCw, ArrowRight, Building2, Tag } from 'lucide-react';

function groupCounts(items, getKey) {
  const map = new Map();
  for (const item of items) {
    const key = getKey(item);
    if (!key) continue;
    map.set(key, (map.get(key) || 0) + 1);
  }
  return Array.from(map.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function AdminOverview() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const fetchReports = useCallback(async () => {
    try {
      const res = await api.getAllReports();
      setReports(res.data || []);
    } catch (err) {
      showToast(err.message || 'Gagal memuat ringkasan laporan.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const totalCount = reports.length;
  const menungguCount = reports.filter((r) => r.status === 'Diajukan').length;
  const ditanganiCount = reports.filter((r) => r.status === 'Diverifikasi' || r.status === 'Diproses').length;
  const selesaiCount = reports.filter((r) => r.status === 'Selesai').length;

  const gedungStats = useMemo(
    () => groupCounts(reports.filter((r) => r.gedung), (r) => r.gedung),
    [reports]
  );
  const categoryStats = useMemo(
    () => groupCounts(reports, (r) => r.category),
    [reports]
  );

  const maxGedung = gedungStats[0]?.count || 1;
  const maxCategory = categoryStats[0]?.count || 1;

  return (
    <div className="page-container">
      {/* Clean Executive Header */}
      <div className="admin-page-head">
        <div>
          <span className="admin-kicker">Administrasi Kampus</span>
          <h1 className="admin-page-title">Ringkasan laporan</h1>
          <p className="admin-page-subtitle">
            Pantau laporan mahasiswa dan tindak lanjutnya secara real-time.
          </p>
        </div>

        <div className="admin-head-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setLoading(true);
              fetchReports();
            }}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            <span>Segarkan</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/admin/reports')}
          >
            <span>Kelola Laporan</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      {/* 4-Column Summary Strip */}
      <div className="admin-kpi-strip">
        <div className="admin-kpi-cell">
          <span className="admin-kpi-label">Total laporan</span>
          <span className="admin-kpi-value">{totalCount}</span>
        </div>
        <div className="admin-kpi-cell">
          <span className="admin-kpi-label">Menunggu verifikasi</span>
          <span className="admin-kpi-value kpi-amber">{menungguCount}</span>
        </div>
        <div className="admin-kpi-cell">
          <span className="admin-kpi-label">Sedang ditangani</span>
          <span className="admin-kpi-value kpi-indigo">{ditanganiCount}</span>
        </div>
        <div className="admin-kpi-cell">
          <span className="admin-kpi-label">Selesai</span>
          <span className="admin-kpi-value kpi-emerald">{selesaiCount}</span>
        </div>
      </div>

      {/* Breakdown Charts Grid */}
      <div className="admin-charts-grid">
        {/* Laporan per Gedung */}
        <section className="card">
          <div className="admin-chart-head">
            <div>
              <h2 className="admin-chart-title">Laporan per gedung</h2>
              <p className="admin-chart-sub">Jumlah laporan fasilitas berdasarkan lokasi</p>
            </div>
            <span className="admin-chart-tag">
              <Building2 size={13} aria-hidden="true" /> GEDUNG
            </span>
          </div>

          <div className="card-body">
            {loading ? (
              <p className="admin-empty-text">Memuat data gedung...</p>
            ) : gedungStats.length === 0 ? (
              <p className="admin-empty-text">Belum ada laporan fasilitas berdasarkan gedung.</p>
            ) : (
              <div className="admin-bar-list">
                {gedungStats.map((item) => (
                  <div key={item.label} className="admin-bar-row">
                    <span className="admin-bar-label" title={item.label}>{item.label}</span>
                    <div className="admin-bar-track">
                      <div
                        className="admin-bar-fill"
                        style={{ width: `${Math.max(10, Math.round((item.count / maxGedung) * 100))}%` }}
                      />
                    </div>
                    <span className="admin-bar-count">{item.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Kategori Terbanyak */}
        <section className="card">
          <div className="admin-chart-head">
            <div>
              <h2 className="admin-chart-title">Kategori terbanyak</h2>
              <p className="admin-chart-sub">Jenis masalah yang paling sering dilaporkan</p>
            </div>
            <span className="admin-chart-tag">
              <Tag size={13} aria-hidden="true" /> KATEGORI
            </span>
          </div>

          <div className="card-body">
            {loading ? (
              <p className="admin-empty-text">Memuat data kategori...</p>
            ) : categoryStats.length === 0 ? (
              <p className="admin-empty-text">Belum ada kategori laporan yang tercatat.</p>
            ) : (
              <div className="admin-bar-list">
                {categoryStats.map((item) => (
                  <div key={item.label} className="admin-bar-row">
                    <span className="admin-bar-label" title={item.label}>{item.label}</span>
                    <div className="admin-bar-track">
                      <div
                        className="admin-bar-fill admin-bar-fill-indigo"
                        style={{ width: `${Math.max(10, Math.round((item.count / maxCategory) * 100))}%` }}
                      />
                    </div>
                    <span className="admin-bar-count">{item.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
