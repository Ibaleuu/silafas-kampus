export const REPORT_TYPES = {
  facility: 'Fasilitas Kampus',
  complaint: 'Keluhan Mahasiswa',
};

export const DEFAULT_URGENCY = 'Sedang';
export const REPORT_URGENCIES = ['Rendah', DEFAULT_URGENCY, 'Tinggi'];

export const FACILITY_CATEGORIES = [
  'AC & Ventilasi',
  'Fasilitas Kelas',
  'Toilet / Sanitasi',
  'Kelistrikan',
  'Jaringan / WiFi',
  'Kebersihan & Taman',
  'Keamanan & Pintu',
  'Lainnya',
];

export const COMPLAINT_CATEGORIES = [
  'Perkuliahan & Jadwal',
  'Administrasi Akademik',
  'Pembayaran & Beasiswa',
  'Sistem & Layanan Digital',
  'Layanan Kemahasiswaan',
  'Keamanan & Kenyamanan Kampus',
  'Kebersihan',
  'Kenyamanan Ruang',
  'Keamanan',
  'Jaringan/WiFi',
  'Kerusakan Fasilitas',
  'Lainnya',
];

export const BUILDINGS = [
  'Gedung A (Teknik)',
  'Gedung B (MIPA)',
  'Gedung C (Ekonomi & Bisnis)',
  'Gedung D (Ilmu Budaya)',
  'Gedung Lab Terpadu',
  'Gedung Rektorat',
  'Perpustakaan Pusat',
  'Auditorium Utama',
];

export const FLOORS = [
  'Lantai Dasar (GF)',
  'Lantai 1',
  'Lantai 2',
  'Lantai 3',
  'Lantai 4',
  'Lantai 5',
  'Area Outdoor / Parkir',
];

export function canManageReport(report) {
  return report?.status === 'Diajukan';
}

export function canManageComplaint(report) {
  return canManageReport(report);
}

export const REPORT_STATUSES = {
  Diajukan: { label: 'Menunggu Verifikasi', description: 'Laporan sudah diterima dan menunggu pemeriksaan admin.' },
  Diverifikasi: { label: 'Diverifikasi', description: 'Admin sudah memeriksa laporan.' },
  Diproses: { label: 'Sedang Diproses', description: 'Admin sedang menindaklanjuti laporan.' },
  Selesai: { label: 'Selesai', description: 'Admin telah menyelesaikan tindak lanjut laporan.' },
};

export const REPORT_RATINGS = {
  puas: { label: 'Puas · Sudah Beres', tone: 'success' },
  belum_tuntas: { label: 'Belum Tuntas', tone: 'warning' },
};

export const PERIOD_FILTERS = [
  { value: 'all', label: 'Semua periode' },
  { value: 'today', label: 'Hari ini' },
  { value: '7d', label: '7 hari terakhir' },
  { value: '30d', label: '30 hari terakhir' },
];

export function matchesPeriod(dateString, period) {
  if (!period || period === 'all') return true;
  if (!dateString) return false;
  const date = new Date(dateString);
  const now = new Date();
  if (period === 'today') {
    return (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate()
    );
  }
  const days = period === '7d' ? 7 : 30;
  return now.getTime() - date.getTime() <= days * 24 * 60 * 60 * 1000;
}

export function reportLocation(report) {
  return [report.gedung, report.lantai, report.ruangan].filter(Boolean).join(' · ');
}

export function isSyntheticNimEmail(email) {
  return typeof email === 'string' && email.toLowerCase().endsWith('@nim.silafas.ac.id');
}

export function formatUserIdentity(user) {
  if (!user) return '-';
  if (user.nim) return `NIM ${user.nim}`;
  if (user.email && !isSyntheticNimEmail(user.email)) return user.email;
  return '-';
}
