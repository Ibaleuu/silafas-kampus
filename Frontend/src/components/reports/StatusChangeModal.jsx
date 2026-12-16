import React, { useId, useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { api } from '../../services/api';
import { analytics } from '../../services/analytics';
import { REPORT_STATUSES, REPORT_TYPES, reportLocation } from '../../services/reportLabels';
import { preparePhotoUpload, formatFileSize } from '../../utils/imageCompress';
import { useToast } from '../../context/ToastContext';
import { Loader2, UploadCloud, Trash2, CheckCircle2 } from 'lucide-react';

const NOTE_MAX_LENGTH = 2000;

export function StatusChangeModal({ isOpen, onClose, report, onStatusUpdated }) {
  const [selectedStatus, setSelectedStatus] = useState(report?.status || 'Diajukan');
  const [note, setNote] = useState(report?.admin_note || '');
  const [noteError, setNoteError] = useState('');
  const [resolutionFile, setResolutionFile] = useState(null);
  const [resolutionPreview, setResolutionPreview] = useState(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [loading, setLoading] = useState(false);
  const formId = useId();
  const { showToast } = useToast();

  useEffect(() => {
    if (resolutionPreview) return () => URL.revokeObjectURL(resolutionPreview);
  }, [resolutionPreview]);

  if (!report) return null;
  const location = reportLocation(report);
  const noteChanged = note.trim() !== (report.admin_note || '');
  const statusChanged = selectedStatus !== report.status;
  const photoChanged = Boolean(resolutionFile) || removeExistingPhoto;
  const hasAnyChange = noteChanged || statusChanged || photoChanged;

  const existingPhotoUrl = !removeExistingPhoto ? report.resolution_photo_url : null;
  const activePreview = resolutionPreview || existingPhotoUrl;

  const handlePhotoSelected = async (file) => {
    if (!file || loading) return;
    setPhotoError('');
    try {
      const result = await preparePhotoUpload(file);
      setResolutionFile(result.file);
      setResolutionPreview(URL.createObjectURL(result.file));
      setRemoveExistingPhoto(false);
      if (result.compressed) {
        showToast(
          `Foto perbaikan ${formatFileSize(result.originalSize)} otomatis dikompres menjadi ${formatFileSize(result.finalSize)}.`,
          'info'
        );
      }
    } catch (err) {
      setPhotoError(err.message || 'Foto bukti perbaikan tidak valid.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || !hasAnyChange) return;
    setLoading(true);
    setNoteError('');
    setPhotoError('');

    try {
      let payload;
      if (resolutionFile) {
        const fd = new FormData();
        if (statusChanged) fd.append('status', selectedStatus);
        if (noteChanged) fd.append('admin_note', note.trim());
        fd.append('resolution_photo', resolutionFile);
        payload = fd;
      } else {
        payload = {
          ...(statusChanged ? { status: selectedStatus } : {}),
          ...(noteChanged ? { admin_note: note.trim() || null } : {}),
          ...(removeExistingPhoto ? { remove_resolution_photo: true } : {}),
        };
      }

      const res = await api.updateReportStatus(report.id, payload);
      if (statusChanged) {
        analytics.capture('report_status_updated', {
          from_status: report.status,
          to_status: selectedStatus,
          category: report.category,
          actor_role: 'admin',
        });
      }
      showToast(res.message || 'Perubahan laporan berhasil disimpan.', 'success');
      onStatusUpdated(res.data);
      onClose();
    } catch (err) {
      setNoteError(err.data?.errors?.admin_note?.[0] || '');
      showToast(err.message || 'Gagal menyimpan perubahan laporan.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Ubah Status Laporan #${report.id}`}
      maxWidth="560px"
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose} disabled={loading}>
            Batal
          </button>
          <button
            className="btn btn-primary"
            type="submit"
            form={formId}
            disabled={loading || !hasAnyChange}
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Menyimpan...
              </>
            ) : (
              'Simpan Perubahan'
            )}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit}>
        <div style={{ marginBottom: '16px' }}>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            {REPORT_TYPES[report.type || 'facility']} · <strong style={{ color: 'var(--text-main)' }}>{report.category}</strong>
            {location && <span> · {location}</span>}
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {Object.entries(REPORT_STATUSES).map(([status, { description }]) => {
            const isSelected = selectedStatus === status;
            return (
              <label
                key={status}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '12px',
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md)',
                  border: isSelected ? '2px solid var(--primary-600)' : '1px solid var(--border-light)',
                  background: isSelected ? 'var(--primary-50)' : 'var(--bg-surface)',
                  cursor: 'pointer',
                  transition: 'all var(--transition-fast)',
                }}
              >
                <input
                  type="radio"
                  name="status"
                  value={status}
                  checked={isSelected}
                  disabled={loading}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  style={{ marginTop: '3px' }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                    <Badge status={status} size="sm" />
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{description}</p>
                </div>
              </label>
            );
          })}
        </div>

        <div className="form-group" style={{ marginTop: '18px' }}>
          <label className="form-label" htmlFor={`${formId}-note`}>Keterangan admin (opsional)</label>
          <p id={`${formId}-note-help`} className="report-form-help">
            Mahasiswa pelapor dapat membaca keterangan ini di detail laporannya.
          </p>
          <textarea
            id={`${formId}-note`}
            className={`form-control ${noteError ? 'error' : ''}`}
            rows={3}
            maxLength={NOTE_MAX_LENGTH}
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
              setNoteError('');
            }}
            placeholder="Contoh: AC sudah diisi freon dan dibersihkan teknisi pada pukul 14.00."
            aria-describedby={`${formId}-note-help${noteError ? ` ${formId}-note-error` : ''}`}
            aria-invalid={Boolean(noteError)}
            disabled={loading}
          />
          {noteError && <p id={`${formId}-note-error`} className="form-error-msg">{noteError}</p>}
        </div>

        {/* Resolution / After Photo Upload */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" htmlFor={`${formId}-res-photo`} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <CheckCircle2 size={15} color="#059669" /> Foto Bukti Perbaikan / Sesudah (opsional)
          </label>
          <p className="report-form-help">
            Unggah foto hasil perbaikan (Before vs After) agar mahasiswa dapat melihat bukti penyelesaian.
          </p>

          {activePreview ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginTop: '8px' }}>
              <img
                src={activePreview}
                alt="Pratinjau foto bukti perbaikan"
                style={{ width: '96px', height: '72px', objectFit: 'cover', borderRadius: '10px', border: '1.5px solid #a7f3d0' }}
              />
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <label htmlFor={`${formId}-res-photo`} className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <UploadCloud size={14} /> Ganti foto
                </label>
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  disabled={loading}
                  onClick={() => {
                    setResolutionFile(null);
                    setResolutionPreview(null);
                    if (report.resolution_photo_url) setRemoveExistingPhoto(true);
                  }}
                >
                  <Trash2 size={14} /> Hapus
                </button>
              </div>
            </div>
          ) : (
            <label
              htmlFor={`${formId}-res-photo`}
              className="btn btn-secondary btn-sm"
              style={{ marginTop: '6px', cursor: loading ? 'not-allowed' : 'pointer' }}
            >
              <UploadCloud size={15} /> Pilih Foto Bukti Perbaikan
            </label>
          )}

          <input
            id={`${formId}-res-photo`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            style={{ display: 'none' }}
            disabled={loading}
            onChange={(e) => {
              if (e.target.files?.[0]) handlePhotoSelected(e.target.files[0]);
            }}
          />
          {photoError && <p className="form-error-msg">{photoError}</p>}
        </div>
      </form>
    </Modal>
  );
}
