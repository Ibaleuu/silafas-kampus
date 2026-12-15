import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import Busboy from 'busboy';
import pg from 'pg';

const { Pool } = pg;

const STATUSES = ['Diajukan', 'Diverifikasi', 'Diproses', 'Selesai'];
const URGENCIES = ['Rendah', 'Sedang', 'Tinggi'];
const ALLOWED_PHOTO_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

let pool;
let initializedPromise = null;

function getPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL || process.env.DB_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL / DB_URL belum dikonfigurasi.');
    }
    pool = new Pool({
      connectionString,
      ssl: { rejectUnauthorized: false },
      max: 5,
    });
  }
  return pool;
}

async function ensureDatabaseReady() {
  if (!initializedPromise) {
    initializedPromise = (async () => {
      const db = getPool();
      await db.query(`
        CREATE TABLE IF NOT EXISTS users (
          id BIGSERIAL PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          email VARCHAR(255) NOT NULL UNIQUE,
          email_verified_at TIMESTAMP NULL,
          password VARCHAR(255) NOT NULL,
          role VARCHAR(50) NOT NULL DEFAULT 'mahasiswa',
          remember_token VARCHAR(100) NULL,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
      `);

      await db.query(`
        CREATE TABLE IF NOT EXISTS personal_access_tokens (
          id BIGSERIAL PRIMARY KEY,
          tokenable_type VARCHAR(255) NOT NULL,
          tokenable_id BIGINT NOT NULL,
          name VARCHAR(255) NOT NULL,
          token VARCHAR(64) NOT NULL UNIQUE,
          abilities TEXT NULL,
          last_used_at TIMESTAMP NULL,
          expires_at TIMESTAMP NULL,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
      `);

      await db.query(`
        CREATE TABLE IF NOT EXISTS reports (
          id BIGSERIAL PRIMARY KEY,
          user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          type VARCHAR(20) NOT NULL DEFAULT 'facility',
          category VARCHAR(255) NOT NULL,
          gedung VARCHAR(255) NULL,
          lantai VARCHAR(255) NULL,
          ruangan VARCHAR(255) NULL,
          description TEXT NOT NULL,
          photo_url VARCHAR(255) NULL,
          photo_mime VARCHAR(100) NULL,
          photo_data TEXT NULL,
          status VARCHAR(50) NOT NULL DEFAULT 'Diajukan',
          admin_note TEXT NULL,
          urgency VARCHAR(10) NOT NULL DEFAULT 'Sedang',
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
      `);

      // Seed production admin account (no demo student account)
      const adminEmail = (process.env.ADMIN_EMAIL || 'admin@silafas.ac.id').trim().toLowerCase();
      const adminName = process.env.ADMIN_NAME || 'Admin SILAFAS';
      const adminPassword = process.env.ADMIN_PASSWORD || 'AdminSilafas123!';

      const existing = await db.query('SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1', [adminEmail]);
      if (existing.rows.length === 0) {
        const hash = await bcrypt.hash(adminPassword, 10);
        await db.query(
          `INSERT INTO users (name, email, password, role, created_at, updated_at)
           VALUES ($1, $2, $3, 'admin', NOW(), NOW())
           ON CONFLICT (email) DO NOTHING`,
          [adminName, adminEmail, hash]
        );
      }
    })().catch((err) => {
      initializedPromise = null;
      throw err;
    });
  }
  return initializedPromise;
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept');
}

function getOrigin(req) {
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host || '';
  return host ? `${proto}://${host}` : '';
}

function formatReport(row, origin, includeUser = false) {
  const hasPhoto = Boolean(row.has_photo ?? row.photo_data);
  const photoUrl = hasPhoto ? `${origin}/api/reports/${row.id}/photo` : null;

  const formatted = {
    id: Number(row.id),
    user_id: Number(row.user_id),
    type: row.type,
    category: row.category,
    gedung: row.gedung,
    lantai: row.lantai,
    ruangan: row.ruangan,
    description: row.description,
    photo_url: photoUrl,
    status: row.status,
    admin_note: row.admin_note,
    urgency: row.urgency,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };

  if (includeUser) {
    formatted.user = row.user_name
      ? {
          id: Number(row.user_id),
          name: row.user_name,
          email: row.user_email,
        }
      : null;
  }

  return formatted;
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return req.body ? JSON.parse(req.body) : {};
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function readMultipartBody(req) {
  return new Promise((resolve, reject) => {
    const fields = {};
    let photo = null;
    let photoTooLarge = false;

    const busboy = Busboy({
      headers: req.headers,
      limits: {
        fileSize: MAX_PHOTO_BYTES + 1,
        files: 1,
      },
    });

    busboy.on('field', (name, val) => {
      fields[name] = val;
    });

    busboy.on('file', (name, file, info) => {
      if (name !== 'photo') {
        file.resume();
        return;
      }
      const chunks = [];
      let total = 0;

      file.on('data', (chunk) => {
        total += chunk.length;
        if (total <= MAX_PHOTO_BYTES) {
          chunks.push(chunk);
        } else {
          photoTooLarge = true;
        }
      });

      file.on('limit', () => {
        photoTooLarge = true;
      });

      file.on('end', () => {
        photo = {
          filename: info.filename,
          mimeType: info.mimeType,
          buffer: Buffer.concat(chunks),
          tooLarge: photoTooLarge,
        };
      });
    });

    busboy.on('error', reject);
    busboy.on('finish', () => resolve({ fields, photo }));

    if (Buffer.isBuffer(req.body)) {
      busboy.end(req.body);
    } else {
      req.pipe(busboy);
    }
  });
}

async function authenticate(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const rawToken = authHeader.slice(7).trim();
  if (!rawToken) return null;

  const pipeIdx = rawToken.indexOf('|');
  const tokenId = pipeIdx !== -1 ? rawToken.slice(0, pipeIdx) : null;
  const plainToken = pipeIdx !== -1 ? rawToken.slice(pipeIdx + 1) : rawToken;
  const hashedToken = crypto.createHash('sha256').update(plainToken).digest('hex');

  const db = getPool();
  const params = tokenId && /^\d+$/.test(tokenId) ? [hashedToken, Number(tokenId)] : [hashedToken];
  const query =
    params.length === 2
      ? `SELECT u.id, u.name, u.email, u.role, t.id AS token_id
         FROM personal_access_tokens t
         JOIN users u ON u.id = t.tokenable_id
         WHERE t.token = $1 AND t.id = $2
         LIMIT 1`
      : `SELECT u.id, u.name, u.email, u.role, t.id AS token_id
         FROM personal_access_tokens t
         JOIN users u ON u.id = t.tokenable_id
         WHERE t.token = $1
         LIMIT 1`;

  const result = await db.query(query, params);
  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  db.query('UPDATE personal_access_tokens SET last_used_at = NOW() WHERE id = $1', [row.token_id]).catch(() => {});

  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    role: row.role,
  };
}

function resolveRoute(req) {
  const urlObj = new URL(req.url, 'http://localhost');
  const rewritten = urlObj.searchParams.get('__route');
  if (rewritten === '__up') {
    return { path: '/up', searchParams: urlObj.searchParams };
  }
  if (rewritten !== null) {
    return { path: `/api/${rewritten.replace(/^\/+/, '')}`, searchParams: urlObj.searchParams };
  }
  return { path: urlObj.pathname, searchParams: urlObj.searchParams };
}

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  setCors(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const { path, searchParams } = resolveRoute(req);
  const method = (req.method || 'GET').toUpperCase();
  const origin = getOrigin(req);

  if (path === '/up' || path === '/api/up') {
    return sendJson(res, 200, { app: 'SILAFAS API', status: 'ok' });
  }

  try {
    await ensureDatabaseReady();
    const db = getPool();

    // 1. Register
    if ((path === '/api/auth/register' || path === '/api/register') && method === 'POST') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      const errors = {};
      if (!name || name.length > 255) errors.name = ['Nama lengkap wajib diisi (maksimal 255 karakter).'];
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) {
        errors.email = ['Format email tidak valid.'];
      }
      if (!password || password.length < 8) {
        errors.password = ['Password minimal 8 karakter.'];
      }

      if (Object.keys(errors).length > 0) {
        return sendJson(res, 422, { message: Object.values(errors)[0][0], errors });
      }

      const dup = await db.query('SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1', [email]);
      if (dup.rows.length > 0) {
        return sendJson(res, 422, {
          message: 'Email sudah terdaftar. Silakan gunakan email lain atau langsung masuk.',
          errors: { email: ['Email sudah terdaftar.'] },
        });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const inserted = await db.query(
        `INSERT INTO users (name, email, password, role, created_at, updated_at)
         VALUES ($1, $2, $3, 'mahasiswa', NOW(), NOW())
         RETURNING id, name, email, role`,
        [name, email, passwordHash]
      );
      const user = inserted.rows[0];

      return sendJson(res, 201, {
        message: 'Registrasi berhasil.',
        data: {
          id: Number(user.id),
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    }

    // 2. Login
    if (path === '/api/auth/login' && method === 'POST') {
      const body = await readJsonBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (!email || !password) {
        return sendJson(res, 422, { message: 'Email dan password wajib diisi.' });
      }

      const result = await db.query(
        'SELECT id, name, email, password, role FROM users WHERE LOWER(email) = $1 LIMIT 1',
        [email]
      );
      if (result.rows.length === 0) {
        return sendJson(res, 401, { message: 'Email atau password salah.' });
      }

      const user = result.rows[0];
      const normalizedHash = user.password.startsWith('$2y$')
        ? `$2b$${user.password.slice(4)}`
        : user.password;
      const valid = await bcrypt.compare(password, normalizedHash);
      if (!valid) {
        return sendJson(res, 401, { message: 'Email atau password salah.' });
      }

      const plainToken = crypto.randomBytes(24).toString('hex');
      const hashedToken = crypto.createHash('sha256').update(plainToken).digest('hex');
      const tokenRow = await db.query(
        `INSERT INTO personal_access_tokens (tokenable_type, tokenable_id, name, token, abilities, created_at, updated_at)
         VALUES ('App\\Models\\User', $1, 'auth_token', $2, '["*"]', NOW(), NOW())
         RETURNING id`,
        [user.id, hashedToken]
      );
      const fullToken = `${tokenRow.rows[0].id}|${plainToken}`;

      return sendJson(res, 200, {
        message: 'Login berhasil.',
        token: fullToken,
        token_type: 'Bearer',
        user: {
          id: Number(user.id),
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    }

    // 3. Public report photo endpoint
    const photoMatch = path.match(/^\/api\/reports\/(\d+)\/photo$/);
    if (photoMatch && method === 'GET') {
      const reportId = Number(photoMatch[1]);
      const result = await db.query(
        'SELECT photo_mime, photo_data FROM reports WHERE id = $1 LIMIT 1',
        [reportId]
      );
      if (result.rows.length === 0 || !result.rows[0].photo_data) {
        return sendJson(res, 404, { message: 'Foto laporan tidak ditemukan.' });
      }
      const { photo_mime: mime, photo_data: base64 } = result.rows[0];
      const buf = Buffer.from(base64, 'base64');
      res.statusCode = 200;
      res.setHeader('Content-Type', mime || 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.end(buf);
      return;
    }

    // Protected endpoints require Bearer token
    const currentUser = await authenticate(req);
    if (!currentUser) {
      return sendJson(res, 401, { message: 'Sesi login tidak valid atau telah berakhir. Silakan masuk kembali.' });
    }

    // 4. Current user profile
    if (path === '/api/user' && method === 'GET') {
      return sendJson(res, 200, currentUser);
    }

    // 5. Student: List my reports
    if (path === '/api/reports/my-reports' && method === 'GET') {
      const result = await db.query(
        `SELECT id, user_id, type, category, gedung, lantai, ruangan, description,
                (photo_data IS NOT NULL) AS has_photo, status, admin_note, urgency, created_at, updated_at
         FROM reports
         WHERE user_id = $1
         ORDER BY created_at DESC, id DESC`,
        [currentUser.id]
      );
      return sendJson(res, 200, {
        message: 'Daftar laporan berhasil diambil.',
        data: result.rows.map((row) => formatReport(row, origin)),
      });
    }

    // 6. Student: Create report (facility with photo OR complaint)
    if (path === '/api/reports' && method === 'POST') {
      const contentType = req.headers['content-type'] || '';
      let fields = {};
      let photo = null;

      if (contentType.includes('multipart/form-data')) {
        const parsed = await readMultipartBody(req);
        fields = parsed.fields;
        photo = parsed.photo;
      } else {
        fields = await readJsonBody(req);
      }

      const type = String(fields.type || 'facility').trim();
      const isFacility = type === 'facility';
      const category = String(fields.category || '').trim();
      const gedung = fields.gedung ? String(fields.gedung).trim() : null;
      const lantai = fields.lantai ? String(fields.lantai).trim() : null;
      const ruangan = fields.ruangan ? String(fields.ruangan).trim() : null;
      const description = String(fields.description || '').trim();
      const urgency = String(fields.urgency || 'Sedang').trim();

      const errors = {};
      if (!['facility', 'complaint'].includes(type)) errors.type = ['Jenis laporan tidak valid.'];
      if (!category || category.length > 255) errors.category = ['Kategori wajib diisi.'];
      if (!description) errors.description = ['Deskripsi wajib diisi.'];
      if (!URGENCIES.includes(urgency)) errors.urgency = ['Tingkat urgensi tidak valid.'];

      if (isFacility) {
        if (!gedung) errors.gedung = ['Gedung wajib diisi.'];
        if (!lantai) errors.lantai = ['Lantai wajib diisi.'];
        if (!ruangan) errors.ruangan = ['Ruangan wajib diisi.'];
        if (!photo || !photo.buffer || photo.buffer.length === 0) {
          errors.photo = ['Foto bukti kerusakan wajib diunggah.'];
        } else if (photo.tooLarge) {
          errors.photo = ['Ukuran foto maksimal 2 MB.'];
        } else if (!ALLOWED_PHOTO_MIMES.has(photo.mimeType)) {
          errors.photo = ['Format foto harus JPG, JPEG, atau PNG.'];
        }
      } else if (photo && photo.buffer && photo.buffer.length > 0) {
        errors.photo = ['Formulir keluhan mahasiswa tidak menerima unggahan foto.'];
      }

      if (Object.keys(errors).length > 0) {
        return sendJson(res, 422, { message: Object.values(errors)[0][0], errors });
      }

      const photoMime = isFacility && photo ? photo.mimeType : null;
      const photoData = isFacility && photo ? photo.buffer.toString('base64') : null;

      const inserted = await db.query(
        `INSERT INTO reports (user_id, type, category, gedung, lantai, ruangan, description, photo_mime, photo_data, status, urgency, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'Diajukan', $10, NOW(), NOW())
         RETURNING id, user_id, type, category, gedung, lantai, ruangan, description,
                   (photo_data IS NOT NULL) AS has_photo, status, admin_note, urgency, created_at, updated_at`,
        [
          currentUser.id,
          type,
          category,
          isFacility ? gedung : null,
          isFacility ? lantai : null,
          isFacility ? ruangan : null,
          description,
          photoMime,
          photoData,
          urgency,
        ]
      );

      return sendJson(res, 201, {
        message: 'Laporan berhasil dibuat.',
        data: formatReport(inserted.rows[0], origin),
      });
    }

    // 7. Student: Edit or cancel own pending complaint
    const reportMatch = path.match(/^\/api\/reports\/(\d+)$/);
    if (reportMatch && (method === 'PATCH' || method === 'DELETE')) {
      const reportId = Number(reportMatch[1]);
      const found = await db.query(
        `SELECT id, user_id, type, category, gedung, lantai, ruangan, description,
                (photo_data IS NOT NULL) AS has_photo, status, admin_note, urgency, created_at, updated_at
         FROM reports WHERE id = $1 LIMIT 1`,
        [reportId]
      );
      if (found.rows.length === 0) {
        return sendJson(res, 404, { message: 'Laporan tidak ditemukan.' });
      }
      const report = found.rows[0];
      if (currentUser.role !== 'mahasiswa' || Number(report.user_id) !== currentUser.id) {
        return sendJson(res, 403, { message: 'Anda hanya dapat mengelola keluhan sendiri.' });
      }
      if (report.type !== 'complaint' || report.status !== 'Diajukan') {
        return sendJson(res, 422, {
          message: 'Hanya keluhan yang masih menunggu verifikasi yang dapat diubah atau dibatalkan.',
        });
      }

      if (method === 'DELETE') {
        await db.query('DELETE FROM reports WHERE id = $1', [reportId]);
        return sendJson(res, 200, { message: 'Keluhan berhasil dibatalkan.' });
      }

      const body = await readJsonBody(req);
      const nextCategory = body.category !== undefined ? String(body.category).trim() : report.category;
      const nextDescription = body.description !== undefined ? String(body.description).trim() : report.description;
      const nextUrgency = body.urgency !== undefined ? String(body.urgency).trim() : report.urgency;

      if (!nextCategory || !nextDescription || !URGENCIES.includes(nextUrgency)) {
        return sendJson(res, 422, { message: 'Perubahan keluhan tidak valid.' });
      }

      const updated = await db.query(
        `UPDATE reports
         SET category = $1, description = $2, urgency = $3, updated_at = NOW()
         WHERE id = $4
         RETURNING id, user_id, type, category, gedung, lantai, ruangan, description,
                   (photo_data IS NOT NULL) AS has_photo, status, admin_note, urgency, created_at, updated_at`,
        [nextCategory, nextDescription, nextUrgency, reportId]
      );

      return sendJson(res, 200, {
        message: 'Keluhan berhasil diperbarui.',
        data: formatReport(updated.rows[0], origin),
      });
    }

    // 8. Admin check
    if (path === '/api/admin/check' && method === 'GET') {
      if (currentUser.role !== 'admin') {
        return sendJson(res, 403, { message: 'Akses khusus admin.' });
      }
      return sendJson(res, 200, { message: 'Akses admin berhasil.' });
    }

    // 9. Admin: Get all reports
    if (path === '/api/admin/reports' && method === 'GET') {
      if (currentUser.role !== 'admin') {
        return sendJson(res, 403, { message: 'Akses khusus admin.' });
      }
      const statusFilter = searchParams.get('status') || '';
      const gedungFilter = searchParams.get('gedung') || '';

      if (statusFilter && !STATUSES.includes(statusFilter)) {
        return sendJson(res, 422, { message: 'Filter laporan tidak valid.' });
      }

      const conditions = [];
      const values = [];
      if (statusFilter) {
        values.push(statusFilter);
        conditions.push(`r.status = $${values.length}`);
      }
      if (gedungFilter) {
        values.push(gedungFilter);
        conditions.push(`r.gedung = $${values.length}`);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const result = await db.query(
        `SELECT r.id, r.user_id, r.type, r.category, r.gedung, r.lantai, r.ruangan, r.description,
                (r.photo_data IS NOT NULL) AS has_photo, r.status, r.admin_note, r.urgency, r.created_at, r.updated_at,
                u.name AS user_name, u.email AS user_email
         FROM reports r
         LEFT JOIN users u ON u.id = r.user_id
         ${whereClause}
         ORDER BY r.created_at DESC, r.id DESC`,
        values
      );

      return sendJson(res, 200, {
        message: 'Daftar seluruh laporan berhasil diambil.',
        data: result.rows.map((row) => formatReport(row, origin, true)),
      });
    }

    // 10. Admin: Update report status / admin_note
    const adminStatusMatch = path.match(/^\/api\/admin\/reports\/(\d+)\/status$/);
    if (adminStatusMatch && method === 'PATCH') {
      if (currentUser.role !== 'admin') {
        return sendJson(res, 403, { message: 'Akses khusus admin.' });
      }
      const reportId = Number(adminStatusMatch[1]);
      const body = await readJsonBody(req);

      const hasStatus = Object.hasOwn(body, 'status') && body.status !== undefined;
      const hasNote = Object.hasOwn(body, 'admin_note');

      if (!hasStatus && !hasNote) {
        return sendJson(res, 422, { message: 'Perubahan laporan tidak valid.' });
      }
      if (hasStatus && !STATUSES.includes(body.status)) {
        return sendJson(res, 422, { message: 'Status laporan tidak valid.' });
      }
      if (hasNote && body.admin_note !== null && typeof body.admin_note !== 'string') {
        return sendJson(res, 422, { message: 'Keterangan admin harus berupa teks.' });
      }
      if (hasNote && typeof body.admin_note === 'string' && body.admin_note.length > 2000) {
        return sendJson(res, 422, { message: 'Keterangan admin maksimal 2.000 karakter.' });
      }

      const existing = await db.query('SELECT id, status, admin_note FROM reports WHERE id = $1 LIMIT 1', [reportId]);
      if (existing.rows.length === 0) {
        return sendJson(res, 404, { message: 'Laporan tidak ditemukan.' });
      }

      const nextStatus = hasStatus ? body.status : existing.rows[0].status;
      const nextNote = hasNote ? body.admin_note : existing.rows[0].admin_note;

      await db.query(
        'UPDATE reports SET status = $1, admin_note = $2, updated_at = NOW() WHERE id = $3',
        [nextStatus, nextNote, reportId]
      );

      const refreshed = await db.query(
        `SELECT r.id, r.user_id, r.type, r.category, r.gedung, r.lantai, r.ruangan, r.description,
                (r.photo_data IS NOT NULL) AS has_photo, r.status, r.admin_note, r.urgency, r.created_at, r.updated_at,
                u.name AS user_name, u.email AS user_email
         FROM reports r
         LEFT JOIN users u ON u.id = r.user_id
         WHERE r.id = $1 LIMIT 1`,
        [reportId]
      );

      return sendJson(res, 200, {
        message: 'Perubahan laporan berhasil disimpan.',
        data: formatReport(refreshed.rows[0], origin, true),
      });
    }

    // 11. Admin: Delete report
    const adminDeleteReportMatch = path.match(/^\/api\/admin\/reports\/(\d+)$/);
    if (adminDeleteReportMatch && method === 'DELETE') {
      if (currentUser.role !== 'admin') {
        return sendJson(res, 403, { message: 'Akses khusus admin.' });
      }
      const reportId = Number(adminDeleteReportMatch[1]);
      const deleted = await db.query('DELETE FROM reports WHERE id = $1 RETURNING id', [reportId]);
      if (deleted.rows.length === 0) {
        return sendJson(res, 404, { message: 'Laporan tidak ditemukan.' });
      }
      return sendJson(res, 200, { message: 'Laporan berhasil dihapus.' });
    }

    // 12. Admin: List registered users
    if (path === '/api/admin/users' && method === 'GET') {
      if (currentUser.role !== 'admin') {
        return sendJson(res, 403, { message: 'Akses khusus admin.' });
      }
      const search = (searchParams.get('search') || '').trim();
      const values = [];
      let whereClause = '';
      if (search) {
        values.push(`%${search}%`);
        whereClause = 'WHERE u.name ILIKE $1 OR u.email ILIKE $1';
      }

      const result = await db.query(
        `SELECT u.id, u.name, u.email, u.role, u.created_at,
                COUNT(r.id)::int AS reports_count
         FROM users u
         LEFT JOIN reports r ON r.user_id = u.id
         ${whereClause}
         GROUP BY u.id
         ORDER BY u.created_at DESC, u.id DESC`,
        values
      );

      return sendJson(res, 200, {
        message: 'Daftar akun pengguna berhasil diambil.',
        data: result.rows.map((u) => ({
          id: Number(u.id),
          name: u.name,
          email: u.email,
          role: u.role,
          reports_count: Number(u.reports_count || 0),
          created_at: u.created_at,
        })),
      });
    }

    // 13. Admin: Delete user account (cannot delete self)
    const adminDeleteUserMatch = path.match(/^\/api\/admin\/users\/(\d+)$/);
    if (adminDeleteUserMatch && method === 'DELETE') {
      if (currentUser.role !== 'admin') {
        return sendJson(res, 403, { message: 'Akses khusus admin.' });
      }
      const userId = Number(adminDeleteUserMatch[1]);
      if (userId === currentUser.id) {
        return sendJson(res, 422, { message: 'Anda tidak dapat menghapus akun admin yang sedang digunakan.' });
      }

      await db.query('DELETE FROM personal_access_tokens WHERE tokenable_id = $1', [userId]);
      const deleted = await db.query('DELETE FROM users WHERE id = $1 RETURNING id', [userId]);
      if (deleted.rows.length === 0) {
        return sendJson(res, 404, { message: 'Akun pengguna tidak ditemukan.' });
      }
      return sendJson(res, 200, { message: 'Akun pengguna berhasil dihapus.' });
    }

    return sendJson(res, 404, { message: 'Endpoint API tidak ditemukan.' });
  } catch (err) {
    console.error('[SILAFAS API Error]', err);
    return sendJson(res, 500, {
      message: 'Terjadi gangguan pada server SILAFAS. Silakan coba lagi.',
    });
  }
}
