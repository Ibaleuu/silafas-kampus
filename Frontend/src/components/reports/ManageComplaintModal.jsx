import React, { useId, useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { UrgencyField } from './ReportUrgency';
import { api } from '../../services/api';
import {
  BUILDINGS,
  COMPLAINT_CATEGORIES,
  DEFAULT_URGENCY,
  FACILITY_CATEGORIES,
  FLOORS,
} from '../../services/reportLabels';
import { preparePhotoUpload, formatFileSize } from '../../utils/imageCompress';
import { useToast } from '../../context/ToastContext';
import { UploadCloud } from 'lucide-react';

export function ManageComplaintModal({ report, action, onClose, onSaved, onUnavailable }) {
  const canceling = action === 'cancel';
  const isFacility = (report.type || 'facility') === 'facility';
  const itemLabel = isFacility ? 'Laporan Fasilitas' : 'Keluhan';
  const formId = useId();
  const { showToast } = useToast();

  const [category, setCategory] = useState(report.category);
  const [gedung, setGedung] = useState(report.gedung || '');
  const [lantai, setLantai] = useState(report.lantai || '');
  const [ruangan, setRuangan] = useState(report.ruangan || '');
  const [description, setDescription] = useState(report.description);
  const [urgency, setUrgency] = useState(report.urgency ?? DEFAULT_URGENCY);
  const [newPhoto, setNewPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const categories = [
    ...new Set([report.category, ...(isFacility ? FACILITY_CATEGORIES : COMPLAINT_CATEGORIES)]),
  ];
  const buildingOptions = [...new Set([report.gedung, ...BUILDINGS].filter(Boolean))];
  const floorOptions = [...new Set([report.lantai, ...FLOORS].filter(Boolean))];

  useEffect(() => {
    if (photoPreview) return () => URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  async function handlePhotoChange(file) {
    if (!file) return;
    try {
      const result = await preparePhotoUpload(file);
      setNewPhoto(result.file);
      setPhotoPreview(URL.createObjectURL(result.file));
      setError('');
      if (result.compressed) {
        showToast(
          `Foto ${formatFileSize(result.originalSize)} otomatis dikompres menjadi ${formatFileSize(result.finalSize)}.`,
          'info'
        );
      }
    } catch (err) {
      setError(err.message || 'Foto tidak valid.');
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;

    if (!canceling) {
      if (description.trim().length < 10) {
        setError('Deskripsi minimal 10 karakter.');
        return;
      }
      if (isFacility && (!gedung.trim() || !lantai.trim() || !ruangan.trim())) {
        setError('Gedung, lantai, dan ruangan wajib diisi.');
        return;
      }
    }

    setError('');
    setLoading(true);
    try {
      let response;
      if (canceling) {
        response = await api.cancelReport(report.id);
      } else if (isFacility && newPhoto) {
        const fd = new FormData();
        fd.append('category', category);
        fd.append('gedung', gedung.trim());
        fd.append('lantai', lantai.trim());
        fd.append('ruangan', ruangan.trim());
        fd.append('description', description.trim());
        fd.append('photo', newPhoto);
        response = await api.updateReport(report.id, fd);
      } else if (isFacility) {
        response = await api.updateReport(report.id, {
          category,
          gedung: gedung.trim(),
          lantai: lantai.trim(),
          ruangan: ruangan.trim(),
          description: description.trim(),
        });
      } else {
        response = await api.updateComplaint(report.id, {
          category,
          description: description.trim(),
          urgency,
        });
      }

      showToast(response.message, 'success');
      onSaved(report.id, canceling ? null : response.data);
    } catch (err) {
      if ([403, 404, 422].includes(err.status) && !err.data?.errors) {
        showToast(err.message, 'error');
        onUnavailable();
      } else {
        setError(err.message || `Perubahan ${itemLabel.toLowerCase()} gagal disimpan.`);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      isOpen
      onClose={() => { if (!loading) onClose(); }}
      title={`${canceling ? 'Batalkan' : 'Edit'} ${itemLabel}`}
      maxWidth="540px"
      footer={(
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
            Kembali
          </button>
          <button
            className={`btn ${canceling ? 'btn-danger' : 'btn-primary'}`}
            type="submit"
            form={formId}
            disabled={loading}
          >
            {loading ? 'Menyimpan…' : canceling ? `Ya, batalkan ${itemLabel.toLowerCase()}` : 'Simpan Perubahan'}
          </button>
        </>
      )}
    >
      <form id={formId} onSubmit={handleSubmit}>
        {canceling ? (
          <p style={{ fontSize: '0.94rem', lineHeight: 1.55 }}>
            {itemLabel} kategori <strong>{report.category}</strong> akan dihapus permanen dari riwayat Anda.
            Tindakan ini tidak dapat dibatalkan.
          </p>
        ) : (
          <>
            <div className="form-group">
              <label className="form-label" htmlFor={`${formId}-category`}>Kategori laporan</label>
              <select
                className="form-control"
                id={`${formId}-category`}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                disabled={loading}
              >
                {categories.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </div>

            {isFacility ? (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label" htmlFor={`${formId}-gedung`}>Gedung</label>
                    <select
                      className="form-control"
                      id={`${formId}-gedung`}
                      value={gedung}
                      onChange={(e) => setGedung(e.target.value)}
                      disabled={loading}
                    >
                      <option value="">Pilih gedung</option>
                      {buildingOptions.map((b) => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor={`${formId}-lantai`}>Lantai</label>
                    <select
                      className="form-control"
                      id={`${formId}-lantai`}
                      value={lantai}
                      onChange={(e) => setLantai(e.target.value)}
                      disabled={loading}
                    >
                      <option value="">Pilih lantai</option>
                      {floorOptions.map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor={`${formId}-ruangan`}>Ruangan / Lokasi Spesifik</label>
                  <input
                    id={`${formId}-ruangan`}
                    type="text"
                    className="form-control"
                    value={ruangan}
                    onChange={(e) => setRuangan(e.target.value)}
                    maxLength={255}
                    disabled={loading}
                  />
                </div>
              </>
            ) : (
              <UrgencyField value={urgency} onChange={setUrgency} disabled={loading} />
            )}

            <div className="form-group">
              <label className="form-label" htmlFor={`${formId}-description`}>
                Deskripsi {isFacility ? 'kerusakan' : 'keluhan'}
              </label>
              <textarea
                className="form-control"
                id={`${formId}-description`}
                rows={4}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                disabled={loading}
                maxLength={1000}
              />
            </div>

            {isFacility && (
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor={`${formId}-photo`}>Ganti foto bukti (opsional)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  {(photoPreview || report.photo_url) && (
                    <img
                      src={photoPreview || report.photo_url}
                      alt="Pratinjau foto laporan"
                      style={{ width: '72px', height: '54px', objectFit: 'cover', borderRadius: '8px', border: '1px solid var(--border-light)' }}
                    />
                  )}
                  <label
                    htmlFor={`${formId}-photo`}
                    className="btn btn-secondary btn-sm"
                    style={{ cursor: loading ? 'not-allowed' : 'pointer' }}
                  >
                    <UploadCloud size={15} /> {newPhoto ? 'Ganti foto lagi' : 'Pilih foto baru'}
                  </label>
                  <input
                    id={`${formId}-photo`}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    style={{ display: 'none' }}
                    disabled={loading}
                    onChange={(e) => {
                      if (e.target.files?.[0]) handlePhotoChange(e.target.files[0]);
                    }}
                  />
                </div>
                <p className="report-form-help" style={{ marginTop: '6px' }}>
                  Foto ukuran besar dari kamera HP otomatis dikompres agar cepat diunggah.
                </p>
              </div>
            )}
          </>
        )}
        {error && <p role="alert" className="form-error-msg" style={{ marginTop: '10px' }}>{error}</p>}
      </form>
    </Modal>
  );
}
