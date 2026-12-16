import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { analytics } from '../services/analytics';
import { COMPLAINT_CATEGORIES, DEFAULT_URGENCY, REPORT_TYPES } from '../services/reportLabels';
import { UrgencyField } from '../components/reports/ReportUrgency';
import { preparePhotoUpload, formatFileSize } from '../utils/imageCompress';
import { useToast } from '../context/ToastContext';
import {
  UploadCloud,
  X,
  FileText,
  Building2,
  Layers,
  MapPin,
  Tag,
  ArrowLeft,
  Send,
  Loader2,
  Sparkles,
} from 'lucide-react';

const FACILITY_CATEGORIES = [
  'AC & Ventilasi',
  'Fasilitas Kelas (Proyektor/Papan Tulis)',
  'Kelistrikan & Stop Kontak',
  'Furnitur & Meubelair (Meja/Kursi)',
  'Toilet & Sanitasi',
  'Komputer & Jaringan Internet',
  'Pintu, Jendela & Kunci',
  'Bangunan & Sarana Lainnya',
];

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

const FLOORS = ['Lantai 1', 'Lantai 2', 'Lantai 3', 'Lantai 4', 'Lantai 5', 'Lantai Rooftop / Luar'];

const QUICK_REPORT_TEMPLATES = [
  {
    label: 'AC Tidak Dingin',
    category: 'AC & Ventilasi',
    description: 'Unit AC ruangan menyala tetapi hanya mengeluarkan angin tidak dingin sehingga ruangan panas saat perkuliahan.',
  },
  {
    label: 'Proyektor Mati / Buram',
    category: 'Fasilitas Kelas (Proyektor/Papan Tulis)',
    description: 'Proyektor kelas tidak menampilkan gambar / kabel konektor HDMI longgar sehingga materi kuliah tidak tampil.',
  },
  {
    label: 'Wi-Fi Kampus Terputus',
    category: 'Komputer & Jaringan Internet',
    description: 'Access point Wi-Fi di area ruangan ini tidak dapat terhubung ke internet (No Internet Access) sejak pagi.',
  },
];

export function CreateReport() {
  const [formData, setFormData] = useState({
    type: 'facility',
    urgency: DEFAULT_URGENCY,
    category: '',
    gedung: '',
    lantai: '',
    ruangan: '',
    description: '',
    photo: null,
  });

  const [preview, setPreview] = useState(null);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const { showToast } = useToast();
  const navigate = useNavigate();
  const showQuickTemplates = analytics.isFeatureEnabled('quick-report-templates', true);
  const isFacility = formData.type === 'facility';
  const categories = isFacility ? FACILITY_CATEGORIES : COMPLAINT_CATEGORIES;

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  useEffect(() => {
    analytics.capture('report_form_started', {
      channel: 'web',
      quick_templates_enabled: showQuickTemplates,
    });
  }, [showQuickTemplates]);

  const applyQuickTemplate = (tpl) => {
    setFormData((prev) => ({
      ...prev,
      category: tpl.category,
      description: tpl.description,
    }));
    setErrors((prev) => ({ ...prev, category: '', description: '' }));
    analytics.capture('quick_template_selected', {
      template_label: tpl.label,
      category: tpl.category,
    });
  };

  const handleFile = async (file) => {
    if (!file || loading) return;

    try {
      const result = await preparePhotoUpload(file);
      setFormData((prev) => ({ ...prev, photo: result.file }));
      setPreview(URL.createObjectURL(result.file));
      setErrors((prev) => ({ ...prev, photo: '' }));
      if (result.compressed) {
        showToast(
          `Foto ${formatFileSize(result.originalSize)} otomatis dikompres menjadi ${formatFileSize(result.finalSize)}.`,
          'info'
        );
      }
      analytics.capture('report_photo_selected', {
        file_type: result.file.type,
        size_bucket: result.file.size < 500 * 1024 ? 'under_500kb' : '500kb_to_2mb',
        compressed: result.compressed,
      });
    } catch (err) {
      setErrors((prev) => ({ ...prev, photo: err.message || 'Foto tidak valid.' }));
      analytics.capture('report_photo_rejected', { reason: 'validation_failed' });
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const removePhoto = () => {
    setFormData((prev) => ({ ...prev, photo: null }));
    setPreview(null);
  };

  const validate = () => {
    const errs = {};
    if (!formData.category) errs.category = 'Pilih kategori laporan.';
    if (isFacility) {
      if (!formData.gedung) errs.gedung = 'Pilih gedung tempat kerusakan.';
      if (!formData.lantai) errs.lantai = 'Pilih lantai tempat kerusakan.';
      if (!formData.ruangan.trim()) errs.ruangan = 'Isi nama atau nomor ruangan.';
      if (!formData.photo) errs.photo = 'Lampirkan foto kerusakan.';
    }
    if (!formData.description.trim()) {
      errs.description = 'Jelaskan apa yang terjadi.';
    } else if (formData.description.trim().length < 10) {
      errs.description = 'Deskripsi minimal 10 karakter.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      showToast('Periksa kembali isian yang ditandai.', 'warning');
      return;
    }

    setLoading(true);
    try {
      const data = new FormData();
      data.append('type', formData.type);
      data.append('category', formData.category);
      data.append('description', formData.description.trim());
      if (isFacility) {
        data.append('gedung', formData.gedung);
        data.append('lantai', formData.lantai);
        data.append('ruangan', formData.ruangan.trim());
        data.append('photo', formData.photo);
      } else {
        data.append('urgency', formData.urgency);
      }

      const res = await api.createReport(data);
      analytics.capture('report_created', {
        category: formData.category,
        type: formData.type,
        gedung: isFacility ? formData.gedung : undefined,
        lantai: isFacility ? formData.lantai : undefined,
        has_photo: isFacility && Boolean(formData.photo),
        channel: 'web',
      });
      showToast(res.message || 'Laporan berhasil dikirim ke admin kampus.', 'success');
      navigate('/dashboard');
    } catch (err) {
      if (err.data?.errors) {
        setErrors(Object.fromEntries(Object.entries(err.data.errors).map(([field, messages]) => [field, messages[0]])));
      }
      analytics.capture('report_create_failed', {
        category: formData.category || 'unset',
      });
      showToast(err.message || 'Gagal mengirim laporan. Periksa kembali isian form.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container" style={{ maxWidth: '860px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
        <div>
          <button
            onClick={() => navigate('/dashboard')}
            className="btn btn-ghost btn-sm"
            style={{ paddingLeft: 0, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <ArrowLeft size={16} /> Kembali ke Dashboard
          </button>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.02em' }}>
            Buat Laporan Kampus
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Laporkan kendala fasilitas, perkuliahan, atau layanan kampus kepada admin.
          </p>
        </div>
      </div>

      <div className="card">
        <form onSubmit={handleSubmit} className="card-body">
          <div className="form-group">
            <label className="form-label" htmlFor="report-type">Jenis laporan</label>
            <select
              id="report-type"
              className="form-control"
              value={formData.type}
              onChange={(e) => {
                setFormData({ ...formData, type: e.target.value, category: '' });
                setErrors({});
              }}
              disabled={loading}
            >
              {Object.entries(REPORT_TYPES).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          {/* PostHog Feature Flag: Quick Report Templates */}
          {isFacility && showQuickTemplates && (
            <div
              style={{
                background: 'var(--primary-50)',
                border: '1px solid var(--primary-100)',
                borderRadius: 'var(--radius-md)',
                padding: '12px 16px',
                marginBottom: '20px',
              }}
            >
              <div
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  color: 'var(--primary-700)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginBottom: '8px',
                }}
              >
                <Sparkles size={14} aria-hidden="true" /> Template Cepat
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {QUICK_REPORT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => applyQuickTemplate(tpl)}
                    disabled={loading}
                    style={{ fontSize: '0.78rem', background: '#ffffff' }}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Category */}
          <div className="form-group">
            <label className="form-label" htmlFor="report-category">
              <Tag size={15} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
              Kategori laporan <span className="required">*</span>
            </label>
            <select
              id="report-category"
              aria-invalid={Boolean(errors.category)}
              aria-describedby={errors.category ? 'report-category-error' : undefined}
              className={`form-control ${errors.category ? 'error' : ''}`}
              value={formData.category}
              onChange={(e) => {
                setFormData({ ...formData, category: e.target.value });
                if (errors.category) setErrors({ ...errors, category: '' });
              }}
              disabled={loading}
            >
              <option value="">Pilih kategori</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            {errors.category && <div id="report-category-error" className="form-error-msg">{errors.category}</div>}
          </div>

          {!isFacility && (
            <UrgencyField value={formData.urgency} disabled={loading} error={errors.urgency}
              onChange={(urgency) => {
                setFormData((prev) => ({ ...prev, urgency }));
                setErrors((prev) => ({ ...prev, urgency: '' }));
              }} />
          )}

          {/* Location 3-columns */}
          {isFacility && <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '16px',
            }}
          >
            <div className="form-group">
              <label className="form-label" htmlFor="report-building">
                <Building2 size={15} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                Gedung <span className="required">*</span>
              </label>
              <select
                id="report-building"
                className={`form-control ${errors.gedung ? 'error' : ''}`}
                value={formData.gedung}
                onChange={(e) => {
                  setFormData({ ...formData, gedung: e.target.value });
                  if (errors.gedung) setErrors({ ...errors, gedung: '' });
                }}
                disabled={loading}
              >
                <option value="">-- Pilih Gedung --</option>
                {BUILDINGS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              {errors.gedung && <div className="form-error-msg">{errors.gedung}</div>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="report-floor">
                <Layers size={15} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                Lantai <span className="required">*</span>
              </label>
              <select
                id="report-floor"
                className={`form-control ${errors.lantai ? 'error' : ''}`}
                value={formData.lantai}
                onChange={(e) => {
                  setFormData({ ...formData, lantai: e.target.value });
                  if (errors.lantai) setErrors({ ...errors, lantai: '' });
                }}
                disabled={loading}
              >
                <option value="">-- Pilih Lantai --</option>
                {FLOORS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
              {errors.lantai && <div className="form-error-msg">{errors.lantai}</div>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="report-room">
                <MapPin size={15} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                Ruangan / Lokasi Spesifik <span className="required">*</span>
              </label>
              <input
                id="report-room"
                type="text"
                maxLength={255}
                className={`form-control ${errors.ruangan ? 'error' : ''}`}
                placeholder="Contoh: Lab Komputer 301"
                value={formData.ruangan}
                onChange={(e) => {
                  setFormData({ ...formData, ruangan: e.target.value });
                  if (errors.ruangan) setErrors({ ...errors, ruangan: '' });
                }}
                disabled={loading}
              />
              {errors.ruangan && <div className="form-error-msg">{errors.ruangan}</div>}
            </div>
          </div>}

          {/* Description */}
          <div className="form-group">
            <label className="form-label" htmlFor="report-description">
              <FileText size={15} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
              {isFacility ? 'Deskripsi kerusakan' : 'Ceritakan keluhan Anda'} <span className="required">*</span>
            </label>
            {!isFacility && (
              <p id="complaint-description-help" className="report-form-help">
                Jelaskan apa yang terjadi dan kapan. Untuk kendala perkuliahan, cantumkan mata kuliah, kelas, dan jadwalnya.
              </p>
            )}
            <textarea
              id="report-description"
              aria-invalid={Boolean(errors.description)}
              aria-describedby={[
                !isFacility && 'complaint-description-help',
                errors.description && 'report-description-error',
              ].filter(Boolean).join(' ') || undefined}
              className={`form-control ${errors.description ? 'error' : ''}`}
              rows={4}
              placeholder={isFacility ? 'Contoh: Proyektor menyala, tetapi gambar tidak tampil.' : 'Contoh: Dosen belum hadir pada jadwal kuliah Basis Data kelas A pukul 09.00.'}
              value={formData.description}
              onChange={(e) => {
                setFormData({ ...formData, description: e.target.value });
                if (errors.description) setErrors({ ...errors, description: '' });
              }}
              maxLength={1000}
              disabled={loading}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              {errors.description ? (
                <div id="report-description-error" className="form-error-msg">{errors.description}</div>
              ) : <span />}
              <div className="char-counter">{formData.description.length} / 1000 karakter</div>
            </div>
          </div>

          {/* Photo Upload with Drag & Drop & Preview */}
          {isFacility && <div className="form-group">
            <label className="form-label" htmlFor={preview ? undefined : 'photo-upload-input'}>
              Unggah Foto Bukti Kerusakan <span className="required">*</span> (Maks. 2MB, JPG/PNG)
            </label>

            {!preview ? (
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                style={{
                  border: dragActive ? '2px dashed var(--primary-600)' : '2px dashed var(--border-strong)',
                  background: dragActive ? 'var(--primary-50)' : 'var(--bg-subtle)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '36px 20px',
                  textAlign: 'center',
                  transition: 'all var(--transition-fast)',
                }}
              >
                <input
                  id="photo-upload-input"
                  type="file"
                  className="form-control"
                  accept="image/jpeg,image/png,image/jpg"
                  onChange={(e) => handleFile(e.target.files[0])}
                  disabled={loading}
                />
                <div
                  style={{
                    width: '52px',
                    height: '52px',
                    borderRadius: '50%',
                    background: 'var(--primary-100)',
                    color: 'var(--primary-600)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 12px',
                  }}
                >
                  <UploadCloud size={26} />
                </div>
                <p style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.95rem' }}>
                  Anda juga bisa menarik dan melepas foto di sini.
                </p>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Format yang didukung: JPG, JPEG, PNG (Maksimal 2MB)
                </p>
              </div>
            ) : (
              <div
                style={{
                  position: 'relative',
                  display: 'inline-block',
                  borderRadius: 'var(--radius-lg)',
                  overflow: 'hidden',
                  border: '1px solid var(--border-light)',
                  boxShadow: 'var(--shadow-md)',
                }}
              >
                <img
                  src={preview}
                  alt="Preview Foto Kerusakan"
                  style={{ width: '100%', maxWidth: '380px', maxHeight: '260px', objectFit: 'cover' }}
                />
                <button
                  type="button"
                  onClick={removePhoto}
                  aria-label="Hapus foto"
                  disabled={loading}
                  style={{
                    position: 'absolute',
                    top: '10px',
                    right: '10px',
                    background: 'rgba(15, 23, 42, 0.75)',
                    color: 'white',
                    borderRadius: '50%',
                    width: '32px',
                    height: '32px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backdropFilter: 'blur(4px)',
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            )}
            {errors.photo && <div className="form-error-msg">{errors.photo}</div>}
          </div>}

          {/* Submit Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '32px' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate('/dashboard')}
              disabled={loading}
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={loading}
              style={{ minWidth: '180px' }}
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> Mengirim Laporan...
                </>
              ) : (
                <>
                  <Send size={18} /> Kirim Laporan
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
