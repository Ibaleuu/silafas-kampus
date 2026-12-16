const MAX_BYTES = 1.85 * 1024 * 1024; // Safety margin under 2MB server limit
const TARGET_TRIGGER_BYTES = 1.2 * 1024 * 1024;
const MAX_DIMENSION = 1600;
const VALID_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export function formatFileSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal membaca berkas gambar.'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Gagal memproses kompresi gambar.'));
        else resolve(blob);
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Automatically resizes and compresses large smartphone camera photos in-browser
 * so uploads stay fast and cleanly within the 2 MB backend limit.
 */
export async function preparePhotoUpload(file) {
  if (!file) throw new Error('Berkas foto tidak valid.');
  if (!VALID_MIMES.has(file.type)) {
    throw new Error('Format foto harus JPG, JPEG, PNG, atau WEBP.');
  }

  const originalSize = file.size;
  if (originalSize <= TARGET_TRIGGER_BYTES) {
    return { file, compressed: false, originalSize, finalSize: originalSize };
  }

  const img = await loadImage(file);
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
  width = Math.max(1, Math.round(width * scale));
  height = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let blob = null;
  for (const quality of [0.84, 0.72, 0.6, 0.48, 0.36]) {
    blob = await canvasToBlob(canvas, quality);
    if (blob.size <= MAX_BYTES) break;
  }

  if (!blob || blob.size > 2 * 1024 * 1024) {
    throw new Error('Foto terlalu besar meski sudah dikompres. Coba pilih foto lain.');
  }

  const baseName = (file.name || 'foto-laporan').replace(/\.[^.]+$/, '');
  const compressedFile = new File([blob], `${baseName}.jpg`, {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });

  return {
    file: compressedFile,
    compressed: true,
    originalSize,
    finalSize: compressedFile.size,
  };
}
