import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { ReportTimeline } from './ReportTimeline';
import { UrgencyBadge } from './ReportUrgency';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { REPORT_RATINGS, REPORT_STATUSES, REPORT_TYPES, formatUserIdentity, reportLocation } from '../../services/reportLabels';
import {
  MapPin,
  Calendar,
  User,
  FileText,
  Image as ImageIcon,
  ThumbsUp,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ExternalLink,
  MessageSquare,
  Send,
} from 'lucide-react';

export function ReportDetailModal({ isOpen, onClose, report, allowFeedback = false, onFeedbackSaved }) {
  const [rating, setRating] = useState(report?.student_rating || '');
  const [feedback, setFeedback] = useState(report?.student_feedback || '');
  const [savingFeedback, setSavingFeedback] = useState(false);

  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [sendingComment, setSendingComment] = useState(false);

  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  useEffect(() => {
    setRating(report?.student_rating || '');
    setFeedback(report?.student_feedback || '');
    setNewComment('');
    if (!isOpen || !report?.id) {
      setComments([]);
      return;
    }
    let cancelled = false;
    setLoadingComments(true);
    api.getReportComments(report.id)
      .then((res) => {
        if (!cancelled) setComments(res.data || []);
      })
      .catch(() => {
        if (!cancelled) setComments([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingComments(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, report]);

  const handleSendComment = async (e) => {
    e.preventDefault();
    const trimmed = newComment.trim();
    if (!trimmed || sendingComment || !report?.id) return;
    setSendingComment(true);
    try {
      const res = await api.addReportComment(report.id, trimmed);
      setComments((prev) => [...prev, res.data]);
      setNewComment('');
    } catch (err) {
      showToast(err.message || 'Gagal mengirim komentar.', 'error');
    } finally {
      setSendingComment(false);
    }
  };

  if (!report) return null;
  const location = reportLocation(report);
  const hasBefore = Boolean(report.photo_url);
  const hasAfter = Boolean(report.resolution_photo_url);
  const canGiveFeedback = allowFeedback && report.status === 'Selesai';
  const existingRatingMeta = report.student_rating ? REPORT_RATINGS[report.student_rating] : null;

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    if (!rating) {
      showToast('Pilih penilaian terlebih dahulu (Puas atau Belum Tuntas).', 'error');
      return;
    }
    setSavingFeedback(true);
    try {
      const res = await api.submitReportFeedback(report.id, {
        rating,
        feedback: feedback.trim() || null,
      });
      showToast(res.message || 'Penilaian berhasil disimpan.', 'success');
      if (onFeedbackSaved) onFeedbackSaved(res.data);
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan penilaian.', 'error');
    } finally {
      setSavingFeedback(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Detail Laporan #${report.id}`}
      maxWidth="740px"
      footer={
        <button className="btn btn-secondary" onClick={onClose}>
          Tutup
        </button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Status Tracker */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>Progres Laporan</span>
            <Badge status={report.status} />
          </div>
          <ReportTimeline currentStatus={report.status} />
          <p className="report-form-help">{REPORT_STATUSES[report.status]?.description}</p>
          {report.type === 'complaint' && <div className="report-urgency"><UrgencyBadge urgency={report.urgency} /></div>}
        </div>

        {report.admin_note && (
          <section style={{ padding: '14px 16px', borderRadius: 'var(--radius-md)', background: 'var(--primary-50)', border: '1px solid var(--primary-100)' }}>
            <h3 style={{ fontSize: '0.9rem', color: 'var(--primary-700)', marginBottom: '6px' }}>Keterangan admin</h3>
            <p style={{ fontSize: '0.92rem', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{report.admin_note}</p>
          </section>
        )}

        {/* Location Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '12px',
            background: 'var(--bg-subtle)',
            padding: '16px',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.78rem', fontWeight: 600 }}>
              <FileText size={15} aria-hidden="true" /> {REPORT_TYPES[report.type || 'facility']}
            </div>
            <div style={{ fontWeight: 600, color: 'var(--primary-700)', marginTop: '2px' }}>{report.category}</div>
          </div>
          {location && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.78rem', fontWeight: 600 }}>
                <MapPin size={15} aria-hidden="true" /> Lokasi
              </div>
              <div style={{ fontWeight: 600, color: 'var(--text-main)', marginTop: '2px' }}>{location}</div>
            </div>
          )}
        </div>

        {/* Reporter info if present */}
        {report.user && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'var(--primary-100)', color: 'var(--primary-700)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <User size={18} />
            </div>
            <div>
              <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-main)' }}>{report.user.name}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {formatUserIdentity(report.user)} (Pelapor)
              </div>
            </div>
          </div>
        )}

        {/* Description */}
        <div>
          <h4 style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px' }}>
            Deskripsi Laporan
          </h4>
          <div
            style={{
              padding: '14px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-light)',
              fontSize: '0.92rem',
              color: 'var(--text-main)',
              lineHeight: 1.6,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
            }}
          >
            {report.description}
          </div>
        </div>

        {/* Before vs After Photos */}
        {(hasBefore || hasAfter) && (
          <div className={hasBefore && hasAfter ? 'before-after-grid' : ''}>
            {hasBefore && (
              <div>
                <h4 style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <ImageIcon size={15} /> {hasAfter ? 'Foto Sebelum (Pelapor)' : 'Foto Laporan'}
                  </span>
                  <a href={report.photo_url} target="_blank" rel="noreferrer" style={{ fontSize: '0.76rem', color: 'var(--primary-600)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    Buka penuh <ExternalLink size={12} />
                  </a>
                </h4>
                <div className="detail-photo-frame">
                  <img src={report.photo_url} alt="Foto kondisi awal laporan" />
                </div>
              </div>
            )}

            {hasAfter && (
              <div>
                <h4 style={{ fontSize: '0.86rem', fontWeight: 700, color: '#059669', marginBottom: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <CheckCircle2 size={15} /> Foto Sesudah (Bukti Perbaikan)
                  </span>
                  <a href={report.resolution_photo_url} target="_blank" rel="noreferrer" style={{ fontSize: '0.76rem', color: '#059669', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    Buka penuh <ExternalLink size={12} />
                  </a>
                </h4>
                <div className="detail-photo-frame detail-photo-after">
                  <img src={report.resolution_photo_url} alt="Foto bukti perbaikan oleh petugas" />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Student Feedback Section (Interactive for Student on Selesai, Read-only summary for Admin/rated) */}
        {canGiveFeedback ? (
          <form onSubmit={handleSubmitFeedback} className="feedback-box">
            <h4 className="feedback-box-title">Konfirmasi &amp; Penilaian Penyelesaian</h4>
            <p className="report-form-help" style={{ marginBottom: '12px' }}>
              Laporan Anda sudah ditandai Selesai. Apakah kendala sudah benar-benar beres di lapangan?
            </p>
            <div className="feedback-rating-options">
              <button
                type="button"
                className={`feedback-option-btn ${rating === 'puas' ? 'active-puas' : ''}`}
                onClick={() => setRating('puas')}
                disabled={savingFeedback}
              >
                <ThumbsUp size={16} /> Puas · Sudah Beres
              </button>
              <button
                type="button"
                className={`feedback-option-btn ${rating === 'belum_tuntas' ? 'active-warn' : ''}`}
                onClick={() => setRating('belum_tuntas')}
                disabled={savingFeedback}
              >
                <AlertCircle size={16} /> Belum Tuntas
              </button>
            </div>
            <textarea
              className="form-control"
              rows={2}
              maxLength={1000}
              placeholder="Catatan tambahan (opsional), misal: AC sudah dingin kembali, terima kasih."
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              disabled={savingFeedback}
              style={{ marginTop: '10px', marginBottom: '10px' }}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={savingFeedback || !rating}>
              {savingFeedback ? (
                <>
                  <Loader2 size={14} className="animate-spin" /> Menyimpan...
                </>
              ) : report.student_rating ? (
                'Perbarui Penilaian'
              ) : (
                'Kirim Penilaian'
              )}
            </button>
          </form>
        ) : existingRatingMeta ? (
          <div className={`feedback-summary ${existingRatingMeta.tone === 'success' ? 'fb-success' : 'fb-warning'}`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '0.88rem' }}>
              {existingRatingMeta.tone === 'success' ? <ThumbsUp size={15} /> : <AlertCircle size={15} />}
              Penilaian Mahasiswa: {existingRatingMeta.label}
            </div>
            {report.student_feedback && (
              <p style={{ fontSize: '0.86rem', marginTop: '6px', whiteSpace: 'pre-wrap' }}>
                “{report.student_feedback}”
              </p>
            )}
          </div>
        ) : null}

        {/* Two-Way Discussion Comments */}
        <section className="comments-section">
          <div className="comments-header">
            <h4 className="comments-title">
              <MessageSquare size={16} color="var(--primary-600)" /> Diskusi &amp; Tindak Lanjut ({comments.length})
            </h4>
          </div>

          {loadingComments ? (
            <p className="report-form-help" style={{ marginBottom: '12px' }}>Memuat diskusi...</p>
          ) : comments.length === 0 ? (
            <p className="report-form-help" style={{ marginBottom: '12px' }}>
              Belum ada pesan. Gunakan kolom di bawah untuk berdiskusi langsung antara pelapor dan admin.
            </p>
          ) : (
            <div className="comments-list">
              {comments.map((c) => {
                const isFromAdmin = c.user?.role === 'admin';
                const isMe = c.user_id === currentUser?.id;
                return (
                  <div key={c.id} className={`comment-bubble ${isFromAdmin ? 'comment-admin' : ''}`}>
                    <div className="comment-meta">
                      <span className="comment-author">
                        {c.user?.name || 'Pengguna'}
                        {isMe && ' (Anda)'}
                        <span className={`comment-role-tag ${isFromAdmin ? 'tag-admin' : 'tag-mhs'}`}>
                          {isFromAdmin ? 'Admin' : 'Mahasiswa'}
                        </span>
                      </span>
                      <span className="comment-time">{formatDate(c.created_at)}</span>
                    </div>
                    <div className="comment-body">{c.message}</div>
                  </div>
                );
              })}
            </div>
          )}

          <form onSubmit={handleSendComment} className="comment-form">
            <input
              type="text"
              className="form-control"
              placeholder={currentUser?.role === 'admin' ? 'Tulis pertanyaan atau balasan untuk mahasiswa...' : 'Tulis balasan atau detail tambahan untuk petugas...'}
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              maxLength={1000}
              disabled={sendingComment}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={sendingComment || !newComment.trim()}
              style={{ height: '44px', flexShrink: 0 }}
            >
              {sendingComment ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
              <span>Kirim</span>
            </button>
          </form>
        </section>

        {/* Timestamps */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          <Calendar size={14} aria-hidden="true" />
          <span>Dikirim {formatDate(report.created_at)}</span>
          {report.updated_at && <span>· Terakhir diperbarui {formatDate(report.updated_at)}</span>}
        </div>
      </div>
    </Modal>
  );
}
