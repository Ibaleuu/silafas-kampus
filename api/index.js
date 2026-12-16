import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import Busboy from 'busboy';
import pg from 'pg';

const { Pool } = pg;

const STATUSES = ['Diajukan', 'Diverifikasi', 'Diproses', 'Selesai'];
const URGENCIES = ['Rendah', 'Sedang', 'Tinggi'];
const RATINGS = ['puas', 'belum_tuntas'];
const ROLES = ['mahasiswa', 'admin'];
const ALLOWED_PHOTO_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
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
          resolution_photo_mime VARCHAR(100) NULL,
          resolution_photo_data TEXT NULL,
          status VARCHAR(50) NOT NULL DEFAULT 'Diajukan',
          admin_note TEXT NULL,
          admin_updated_at TIMESTAMP NULL,
          urgency VARCHAR(10) NOT NULL DEFAULT 'Sedang',
          student_rating VARCHAR(20) NULL,
          student_feedback TEXT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
      `);

      // Idempotent upgrades for existing databases
      await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS nim VARCHAR(50) NULL;`);
      await db.query(`CREATE UNIQUE INDEX IF NOT EXISTS users_nim_unique ON users (nim) WHERE nim IS NOT NULL;`);
      await db.query(`ALTER TABLE reports ADD COLUMN IF NOT EXISTS resolution_photo_mime VARCHAR(100) NULL;`);
      await db.query(`ALTER TABLE reports ADD COLUMN IF NOT EXISTS resolution_photo_data TEXT NULL;`);
      await db.query(`ALTER TABLE reports ADD COLUMN IF NOT EXISTS admin_updated_at TIMESTAMP NULL;`);
      await db.query(`ALTER TABLE reports ADD COLUMN IF NOT EXISTS student_rating VARCHAR(20) NULL;`);
      await db.query(`ALTER TABLE reports ADD COLUMN IF NOT EXISTS student_feedback TEXT NULL;`);

      await db.query(`
        CREATE TABLE IF NOT EXISTS report_comments (
          id BIGSERIAL PRIMARY KEY,
          report_id BIGINT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
          user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          message TEXT NOT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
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

const REPORT_SELECT_COLS = `
  id, user_id, type, category, gedung, lantai, ruangan, description,
  (photo_data IS NOT NULL) AS has_photo,
  (resolution_photo_data IS NOT NULL) AS has_resolution_photo,
  status, admin_note, admin_updated_at, urgency, student_rating, student_feedback,
  created_at, updated_at
`;

const REPORT_JOIN_COLS = `
  r.id, r.user_id, r.type, r.category, r.gedung, r.lantai, r.ruangan, r.description,
  (r.photo_data IS NOT NULL) AS has_photo,
  (r.resolution_photo_data IS NOT NULL) AS has_resolution_photo,
  r.status, r.admin_note, r.admin_updated_at, r.urgency, r.student_rating, r.student_feedback,
  r.created_at, r.updated_at,
  u.name AS user_name, u.nim AS user_nim, u.email AS user_email
`;

function formatReport(row, origin, includeUser = false) {
  const hasPhoto = Boolean(row.has_photo ?? row.photo_data);
  const hasResolutionPhoto = Boolean(row.has_resolution_photo ?? row.resolution_photo_data);
  const ts = row.updated_at ? new Date(row.updated_at).getTime() : '';

  const formatted = {
    id: Number(row.id),
    user_id: Number(row.user_id),
    type: row.type,
    category: row.category,
    gedung: row.gedung,
    lantai: row.lantai,
    ruangan: row.ruangan,
    description: row.description,
    photo_url: hasPhoto ? `${origin}/api/reports/${row.id}/photo${ts ? `?v=${ts}` : ''}` : null,
    resolution_photo_url: hasResolutionPhoto
      ? `${origin}/api/reports/${row.id}/resolution-photo${ts ? `?v=${ts}` : ''}`
      : null,
    status: row.status,
    admin_note: row.admin_note,
    admin_updated_at: row.admin_updated_at,
    urgency: row.urgency,
    student_rating: row.student_rating || null,
    student_feedback: row.student_feedback || null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };

  if (includeUser) {
    formatted.user = row.user_name
      ? {
          id: Number(row.user_id),
          name: row.user_name,
          nim: row.user_nim || null,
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

function readMultipartBody(req, acceptedFileFields = ['photo']) {
  const allowedFields = new Set(acceptedFileFields);
  return new Promise((resolve, reject) => {
    const fields = {};
    const files = {};

    const busboy = Busboy({
      headers: req.headers,
      limits: {
        fileSize: MAX_PHOTO_BYTES + 1,
        files: 2,
      },
    });

    busboy.on('field', (name, val) => {
      fields[name] = val;
    });

    busboy.on('file', (name, file, info) => {
      if (!allowedFields.has(name)) {
        file.resume();
        return;
      }
      const chunks = [];
      let total = 0;
      let tooLarge = false;

      file.on('data', (chunk) => {
        total += chunk.length;
        if (total <= MAX_PHOTO_BYTES) {
          chunks.push(chunk);
        } else {
          tooLarge = true;
        }
      });

      file.on('limit', () => {
        tooLarge = true;
      });

      file.on('end', () => {
        files[name] = {
          filename: info.filename,
          mimeType: info.mimeType,
          buffer: Buffer.concat(chunks),
          tooLarge,
        };
      });
    });

    busboy.on('error', reject);
    busboy.on('finish', () => resolve({ fields, files, photo: files.photo || null }));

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
      ? `SELECT u.id, u.name, u.nim, u.email, u.role, t.id AS token_id
         FROM personal_access_tokens t
         JOIN users u ON u.id = t.tokenable_id
         WHERE t.token = $1 AND t.id = $2
         LIMIT 1`
      : `SELECT u.id, u.name, u.nim, u.email, u.role, t.id AS token_id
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
    nim: row.nim || null,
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

    // 0. Public aggregate stats for Landing Page (no personal data)
    if (path === '/api/public/stats' && method === 'GET') {
      const [repStats, userStats] = await Promise.all([
        db.query(`
          SELECT
            COUNT(*)::int AS total_reports,
            COUNT(*) FILTER (WHERE status IN ('Diverifikasi', 'Diproses'))::int AS in_progress,
            COUNT(*) FILTER (WHERE status = 'Selesai')::int AS completed
          FROM reports
        `),
        db.query(`SELECT COUNT(*)::int AS total_students FROM users WHERE role = 'mahasiswa'`),
      ]);
      const r = repStats.rows[0] || {};
      const u = userStats.rows[0] || {};
      return sendJson(res, 200, {
        data: {
          total_reports: Number(r.total_reports || 0),
          in_progress: Number(r.in_progress || 0),
          completed: Number(r.completed || 0),
          total_students: Number(u.total_students || 0),
        },
      });
    }

    // 1. Register (supports NIM-first for mahasiswa, or email for backward compatibility)
    if ((path === '/api/auth/register' || path === '/api/register') && method === 'POST') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const rawNim = String(body.nim || '').replace(/\s+/g, '');
      const rawEmail = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      const errors = {};
      if (!name || name.length > 255) errors.name = ['Nama lengkap wajib diisi (maksimal 255 karakter).'];
      if (rawNim) {
        if (!/^\d{6,20}$/.test(rawNim)) {
          errors.nim = ['NIM harus berupa angka 6 sampai 20 digit (contoh: 2344190009).'];
        }
      } else if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) || rawEmail.length > 255) {
        errors.nim = ['NIM wajib diisi (6–20 digit angka).'];
      }
      if (!password || password.length < 8) {
        errors.password = ['Password minimal 8 karakter.'];
      }

      if (Object.keys(errors).length > 0) {
        return sendJson(res, 422, { message: Object.values(errors)[0][0], errors });
      }

      const finalNim = rawNim || null;
      const finalEmail = rawEmail || `${rawNim}@nim.silafas.ac.id`;

      if (finalNim) {
        const dupNim = await db.query('SELECT id FROM users WHERE nim = $1 LIMIT 1', [finalNim]);
        if (dupNim.rows.length > 0) {
          return sendJson(res, 422, {
            message: 'NIM sudah terdaftar. Silakan langsung masuk dengan NIM tersebut.',
            errors: { nim: ['NIM sudah terdaftar.'] },
          });
        }
      }

      const dupEmail = await db.query('SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1', [finalEmail]);
      if (dupEmail.rows.length > 0) {
        return sendJson(res, 422, {
          message: 'Akun sudah terdaftar. Silakan langsung masuk.',
          errors: { email: ['Akun sudah terdaftar.'] },
        });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const inserted = await db.query(
        `INSERT INTO users (name, nim, email, password, role, created_at, updated_at)
         VALUES ($1, $2, $3, $4, 'mahasiswa', NOW(), NOW())
         RETURNING id, name, nim, email, role`,
        [name, finalNim, finalEmail, passwordHash]
      );
      const user = inserted.rows[0];

      return sendJson(res, 201, {
        message: 'Registrasi berhasil! Silakan masuk dengan NIM Anda.',
        data: {
          id: Number(user.id),
          name: user.name,
          nim: user.nim || null,
          email: user.email,
          role: user.role,
        },
      });
    }

    // 2. Login (accepts NIM or Email)
    if (path === '/api/auth/login' && method === 'POST') {
      const body = await readJsonBody(req);
      const identifier = String(body.identifier || body.nim || body.email || '').trim();
      const password = String(body.password || '');

      if (!identifier || !password) {
        return sendJson(res, 422, { message: 'NIM / Email dan kata sandi wajib diisi.' });
      }

      const result = await db.query(
        'SELECT id, name, nim, email, password, role FROM users WHERE nim = $1 OR LOWER(email) = LOWER($1) LIMIT 1',
        [identifier]
      );
      if (result.rows.length === 0) {
        return sendJson(res, 401, { message: 'NIM / Email atau kata sandi salah.' });
      }

      const user = result.rows[0];
      const normalizedHash = user.password.startsWith('$2y$')
        ? `$2b$${user.password.slice(4)}`
        : user.password;
      const valid = await bcrypt.compare(password, normalizedHash);
      if (!valid) {
        return sendJson(res, 401, { message: 'NIM / Email atau kata sandi salah.' });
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
          nim: user.nim || null,
          email: user.email,
          role: user.role,
        },
      });
    }

    // 3a. Public report photo endpoint (Before)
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
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.end(buf);
      return;
    }

    // 3b. Public resolution photo endpoint (After / Bukti Perbaikan Admin)
    const resPhotoMatch = path.match(/^\/api\/reports\/(\d+)\/resolution-photo$/);
    if (resPhotoMatch && method === 'GET') {
      const reportId = Number(resPhotoMatch[1]);
      const result = await db.query(
        'SELECT resolution_photo_mime, resolution_photo_data FROM reports WHERE id = $1 LIMIT 1',
        [reportId]
      );
      if (result.rows.length === 0 || !result.rows[0].resolution_photo_data) {
        return sendJson(res, 404, { message: 'Foto bukti perbaikan tidak ditemukan.' });
      }
      const { resolution_photo_mime: mime, resolution_photo_data: base64 } = result.rows[0];
      const buf = Buffer.from(base64, 'base64');
      res.statusCode = 200;
      res.setHeader('Content-Type', mime || 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=3600');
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

    // 4b. Update own profile name & optional NIM
    if (path === '/api/user/profile' && method === 'PATCH') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const isStudent = currentUser.role !== 'admin';
      const hasNim = isStudent && Object.hasOwn(body, 'nim');
      const rawNim = hasNim ? String(body.nim || '').replace(/\s+/g, '') : undefined;

      if (!name || name.length > 255) {
        return sendJson(res, 422, {
          message: 'Nama lengkap wajib diisi (maksimal 255 karakter).',
          errors: { name: ['Nama lengkap wajib diisi.'] },
        });
      }

      if (hasNim && rawNim && !/^\d{6,20}$/.test(rawNim)) {
        return sendJson(res, 422, {
          message: 'NIM harus berupa angka 6 sampai 20 digit (contoh: 2344190009).',
        });
      }

      if (hasNim && rawNim) {
        const dup = await db.query('SELECT id FROM users WHERE nim = $1 AND id <> $2 LIMIT 1', [rawNim, currentUser.id]);
        if (dup.rows.length > 0) {
          return sendJson(res, 422, { message: 'NIM tersebut sudah digunakan oleh akun lain.' });
        }
      }

      const nextNim = isStudent ? (hasNim ? (rawNim || null) : currentUser.nim) : null;
      const updated = await db.query(
        `UPDATE users SET name = $1, nim = $2, updated_at = NOW() WHERE id = $3
         RETURNING id, name, nim, email, role`,
        [name, nextNim, currentUser.id]
      );
      const user = updated.rows[0];
      return sendJson(res, 200, {
        message: 'Profil berhasil diperbarui.',
        user: {
          id: Number(user.id),
          name: user.name,
          nim: user.nim || null,
          email: user.email,
          role: user.role,
        },
      });
    }

    // 4c. Change own password
    if (path === '/api/user/password' && method === 'PATCH') {
      const body = await readJsonBody(req);
      const currentPassword = String(body.current_password || '');
      const newPassword = String(body.password || '');

      if (!currentPassword) {
        return sendJson(res, 422, { message: 'Kata sandi saat ini wajib diisi.' });
      }
      if (!newPassword || newPassword.length < 8) {
        return sendJson(res, 422, { message: 'Kata sandi baru minimal 8 karakter.' });
      }

      const row = await db.query('SELECT password FROM users WHERE id = $1 LIMIT 1', [currentUser.id]);
      const storedHash = row.rows[0]?.password || '';
      const normalizedHash = storedHash.startsWith('$2y$') ? `$2b$${storedHash.slice(4)}` : storedHash;
      const matches = await bcrypt.compare(currentPassword, normalizedHash);
      if (!matches) {
        return sendJson(res, 422, { message: 'Kata sandi saat ini tidak sesuai.' });
      }

      const nextHash = await bcrypt.hash(newPassword, 10);
      await db.query('UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2', [nextHash, currentUser.id]);
      return sendJson(res, 200, { message: 'Kata sandi berhasil diperbarui.' });
    }

    // 5. Student: List my reports
    if (path === '/api/reports/my-reports' && method === 'GET') {
      const result = await db.query(
        `SELECT ${REPORT_SELECT_COLS}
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
        const parsed = await readMultipartBody(req, ['photo']);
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
          errors.photo = ['Format foto harus JPG, JPEG, PNG, atau WEBP.'];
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
         RETURNING ${REPORT_SELECT_COLS}`,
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

    // 7. Student: Submit rating / feedback once status === 'Selesai'
    const feedbackMatch = path.match(/^\/api\/reports\/(\d+)\/feedback$/);
    if (feedbackMatch && method === 'PATCH') {
      const reportId = Number(feedbackMatch[1]);
      const found = await db.query('SELECT id, user_id, status FROM reports WHERE id = $1 LIMIT 1', [reportId]);
      if (found.rows.length === 0) {
        return sendJson(res, 404, { message: 'Laporan tidak ditemukan.' });
      }
      const report = found.rows[0];
      if (currentUser.role !== 'mahasiswa' || Number(report.user_id) !== currentUser.id) {
        return sendJson(res, 403, { message: 'Anda hanya dapat memberi penilaian pada laporan sendiri.' });
      }
      if (report.status !== 'Selesai') {
        return sendJson(res, 422, { message: 'Penilaian hanya tersedia setelah laporan berstatus Selesai.' });
      }

      const body = await readJsonBody(req);
      const rating = String(body.rating || '').trim();
      const feedback = body.feedback !== undefined && body.feedback !== null ? String(body.feedback).trim() : null;

      if (!RATINGS.includes(rating)) {
        return sendJson(res, 422, { message: 'Pilihan penilaian tidak valid (pilih Puas atau Belum Tuntas).' });
      }
      if (feedback && feedback.length > 1000) {
        return sendJson(res, 422, { message: 'Umpan balik maksimal 1.000 karakter.' });
      }

      const updated = await db.query(
        `UPDATE reports
         SET student_rating = $1, student_feedback = $2, updated_at = NOW()
         WHERE id = $3
         RETURNING ${REPORT_SELECT_COLS}`,
        [rating, feedback || null, reportId]
      );

      return sendJson(res, 200, {
        message: 'Terima kasih! Penilaian Anda berhasil disimpan.',
        data: formatReport(updated.rows[0], origin),
      });
    }

    // 7b. Two-way report discussion comments (report owner or admin)
    const commentsMatch = path.match(/^\/api\/reports\/(\d+)\/comments$/);
    if (commentsMatch && (method === 'GET' || method === 'POST')) {
      const reportId = Number(commentsMatch[1]);
      const found = await db.query('SELECT id, user_id FROM reports WHERE id = $1 LIMIT 1', [reportId]);
      if (found.rows.length === 0) {
        return sendJson(res, 404, { message: 'Laporan tidak ditemukan.' });
      }
      const isOwner = Number(found.rows[0].user_id) === currentUser.id;
      const isAdmin = currentUser.role === 'admin';
      if (!isOwner && !isAdmin) {
        return sendJson(res, 403, { message: 'Anda tidak memiliki akses ke diskusi laporan ini.' });
      }

      if (method === 'GET') {
        const list = await db.query(
          `SELECT c.id, c.report_id, c.user_id, c.message, c.created_at,
                  u.name AS user_name, u.role AS user_role
           FROM report_comments c
           JOIN users u ON u.id = c.user_id
           WHERE c.report_id = $1
           ORDER BY c.created_at ASC, c.id ASC`,
          [reportId]
        );
        return sendJson(res, 200, {
          data: list.rows.map((c) => ({
            id: Number(c.id),
            report_id: Number(c.report_id),
            user_id: Number(c.user_id),
            message: c.message,
            created_at: c.created_at,
            user: {
              id: Number(c.user_id),
              name: c.user_name,
              role: c.user_role,
            },
          })),
        });
      }

      const body = await readJsonBody(req);
      const message = String(body.message || '').trim();
      if (!message) {
        return sendJson(res, 422, { message: 'Pesan komentar tidak boleh kosong.' });
      }
      if (message.length > 1000) {
        return sendJson(res, 422, { message: 'Komentar maksimal 1.000 karakter.' });
      }

      const inserted = await db.query(
        `INSERT INTO report_comments (report_id, user_id, message, created_at)
         VALUES ($1, $2, $3, NOW())
         RETURNING id, report_id, user_id, message, created_at`,
        [reportId, currentUser.id, message]
      );

      // Notify student when admin replies
      if (isAdmin) {
        await db.query('UPDATE reports SET admin_updated_at = NOW(), updated_at = NOW() WHERE id = $1', [reportId]);
      }

      const c = inserted.rows[0];
      return sendJson(res, 201, {
        message: 'Komentar terkirim.',
        data: {
          id: Number(c.id),
          report_id: Number(c.report_id),
          user_id: Number(c.user_id),
          message: c.message,
          created_at: c.created_at,
          user: {
            id: currentUser.id,
            name: currentUser.name,
            role: currentUser.role,
          },
        },
      });
    }

    // 8. Student: Edit or cancel own pending report (BOTH facility AND complaint while status === 'Diajukan')
    const reportMatch = path.match(/^\/api\/reports\/(\d+)$/);
    if (reportMatch && (method === 'PATCH' || method === 'POST' || method === 'DELETE')) {
      const reportId = Number(reportMatch[1]);
      const found = await db.query(
        `SELECT ${REPORT_SELECT_COLS} FROM reports WHERE id = $1 LIMIT 1`,
        [reportId]
      );
      if (found.rows.length === 0) {
        return sendJson(res, 404, { message: 'Laporan tidak ditemukan.' });
      }
      const report = found.rows[0];
      if (currentUser.role !== 'mahasiswa' || Number(report.user_id) !== currentUser.id) {
        return sendJson(res, 403, { message: 'Anda hanya dapat mengelola laporan sendiri.' });
      }
      if (report.status !== 'Diajukan') {
        return sendJson(res, 422, {
          message: 'Hanya laporan yang masih menunggu verifikasi yang dapat diubah atau dibatalkan.',
        });
      }

      if (method === 'DELETE') {
        await db.query('DELETE FROM reports WHERE id = $1', [reportId]);
        return sendJson(res, 200, {
          message: report.type === 'complaint' ? 'Keluhan berhasil dibatalkan.' : 'Laporan fasilitas berhasil dibatalkan.',
        });
      }

      const contentType = req.headers['content-type'] || '';
      let fields = {};
      let photo = null;
      if (contentType.includes('multipart/form-data')) {
        const parsed = await readMultipartBody(req, ['photo']);
        fields = parsed.fields;
        photo = parsed.photo;
      } else {
        fields = await readJsonBody(req);
      }

      const nextCategory = fields.category !== undefined ? String(fields.category).trim() : report.category;
      const nextDescription = fields.description !== undefined ? String(fields.description).trim() : report.description;
      const nextUrgency = fields.urgency !== undefined ? String(fields.urgency).trim() : report.urgency;
      const nextGedung = fields.gedung !== undefined ? String(fields.gedung).trim() : report.gedung;
      const nextLantai = fields.lantai !== undefined ? String(fields.lantai).trim() : report.lantai;
      const nextRuangan = fields.ruangan !== undefined ? String(fields.ruangan).trim() : report.ruangan;

      if (!nextCategory || !nextDescription || !URGENCIES.includes(nextUrgency)) {
        return sendJson(res, 422, { message: 'Perubahan laporan tidak valid.' });
      }

      if (report.type === 'facility') {
        if (!nextGedung || !nextLantai || !nextRuangan) {
          return sendJson(res, 422, { message: 'Gedung, lantai, dan ruangan wajib diisi.' });
        }
        if (photo && photo.buffer && photo.buffer.length > 0) {
          if (photo.tooLarge) {
            return sendJson(res, 422, { message: 'Ukuran foto maksimal 2 MB.' });
          }
          if (!ALLOWED_PHOTO_MIMES.has(photo.mimeType)) {
            return sendJson(res, 422, { message: 'Format foto harus JPG, JPEG, PNG, atau WEBP.' });
          }
        }
      }

      const updatePhoto = report.type === 'facility' && photo && photo.buffer && photo.buffer.length > 0;
      const updated = updatePhoto
        ? await db.query(
            `UPDATE reports
             SET category = $1, gedung = $2, lantai = $3, ruangan = $4, description = $5,
                 photo_mime = $6, photo_data = $7, updated_at = NOW()
             WHERE id = $8
             RETURNING ${REPORT_SELECT_COLS}`,
            [nextCategory, nextGedung, nextLantai, nextRuangan, nextDescription, photo.mimeType, photo.buffer.toString('base64'), reportId]
          )
        : await db.query(
            `UPDATE reports
             SET category = $1, gedung = $2, lantai = $3, ruangan = $4, description = $5,
                 urgency = $6, updated_at = NOW()
             WHERE id = $7
             RETURNING ${REPORT_SELECT_COLS}`,
            [
              nextCategory,
              report.type === 'facility' ? nextGedung : null,
              report.type === 'facility' ? nextLantai : null,
              report.type === 'facility' ? nextRuangan : null,
              nextDescription,
              nextUrgency,
              reportId,
            ]
          );

      return sendJson(res, 200, {
        message: report.type === 'complaint' ? 'Keluhan berhasil diperbarui.' : 'Laporan fasilitas berhasil diperbarui.',
        data: formatReport(updated.rows[0], origin),
      });
    }

    // 9. Admin check
    if (path === '/api/admin/check' && method === 'GET') {
      if (currentUser.role !== 'admin') {
        return sendJson(res, 403, { message: 'Akses khusus admin.' });
      }
      return sendJson(res, 200, { message: 'Akses admin berhasil.' });
    }

    // 10. Admin: Get all reports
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
        `SELECT ${REPORT_JOIN_COLS}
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

    // 11. Admin: Update report status, admin_note, and optional resolution_photo (After)
    const adminStatusMatch = path.match(/^\/api\/admin\/reports\/(\d+)\/status$/);
    if (adminStatusMatch && (method === 'PATCH' || method === 'POST')) {
      if (currentUser.role !== 'admin') {
        return sendJson(res, 403, { message: 'Akses khusus admin.' });
      }
      const reportId = Number(adminStatusMatch[1]);
      const contentType = req.headers['content-type'] || '';
      let body = {};
      let resolutionPhoto = null;

      if (contentType.includes('multipart/form-data')) {
        const parsed = await readMultipartBody(req, ['resolution_photo']);
        body = parsed.fields;
        resolutionPhoto = parsed.files.resolution_photo || null;
      } else {
        body = await readJsonBody(req);
      }

      const hasStatus = Object.hasOwn(body, 'status') && body.status !== undefined && body.status !== '';
      const hasNote = Object.hasOwn(body, 'admin_note');
      const hasResolutionPhoto = Boolean(resolutionPhoto && resolutionPhoto.buffer && resolutionPhoto.buffer.length > 0);
      const removeResolutionPhoto = body.remove_resolution_photo === 'true' || body.remove_resolution_photo === true;

      if (!hasStatus && !hasNote && !hasResolutionPhoto && !removeResolutionPhoto) {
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
      if (hasResolutionPhoto) {
        if (resolutionPhoto.tooLarge) {
          return sendJson(res, 422, { message: 'Ukuran foto bukti perbaikan maksimal 2 MB.' });
        }
        if (!ALLOWED_PHOTO_MIMES.has(resolutionPhoto.mimeType)) {
          return sendJson(res, 422, { message: 'Format foto bukti perbaikan harus JPG, JPEG, PNG, atau WEBP.' });
        }
      }

      const existing = await db.query(
        'SELECT id, status, admin_note, resolution_photo_mime, resolution_photo_data FROM reports WHERE id = $1 LIMIT 1',
        [reportId]
      );
      if (existing.rows.length === 0) {
        return sendJson(res, 404, { message: 'Laporan tidak ditemukan.' });
      }

      const nextStatus = hasStatus ? body.status : existing.rows[0].status;
      const nextNote = hasNote ? (body.admin_note === '' ? null : body.admin_note) : existing.rows[0].admin_note;
      let nextResMime = existing.rows[0].resolution_photo_mime;
      let nextResData = existing.rows[0].resolution_photo_data;

      if (hasResolutionPhoto) {
        nextResMime = resolutionPhoto.mimeType;
        nextResData = resolutionPhoto.buffer.toString('base64');
      } else if (removeResolutionPhoto) {
        nextResMime = null;
        nextResData = null;
      }

      await db.query(
        `UPDATE reports
         SET status = $1, admin_note = $2, resolution_photo_mime = $3, resolution_photo_data = $4,
             admin_updated_at = NOW(), updated_at = NOW()
         WHERE id = $5`,
        [nextStatus, nextNote, nextResMime, nextResData, reportId]
      );

      const refreshed = await db.query(
        `SELECT ${REPORT_JOIN_COLS}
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

    // 11b. Admin: Bulk update report statuses
    if (path === '/api/admin/reports/bulk-status' && method === 'POST') {
      if (currentUser.role !== 'admin') {
        return sendJson(res, 403, { message: 'Akses khusus admin.' });
      }
      const body = await readJsonBody(req);
      const ids = Array.isArray(body.ids)
        ? body.ids.map(Number).filter((n) => Number.isInteger(n) && n > 0)
        : [];
      const status = String(body.status || '').trim();

      if (ids.length === 0) {
        return sendJson(res, 422, { message: 'Pilih minimal satu laporan.' });
      }
      if (!STATUSES.includes(status)) {
        return sendJson(res, 422, { message: 'Status laporan tidak valid.' });
      }

      const updated = await db.query(
        `UPDATE reports
         SET status = $1, admin_updated_at = NOW(), updated_at = NOW()
         WHERE id = ANY($2::bigint[])
         RETURNING id`,
        [status, ids]
      );

      return sendJson(res, 200, {
        message: `${updated.rowCount} laporan berhasil diperbarui menjadi ${status}.`,
        updated_count: updated.rowCount,
      });
    }

    // 11c. Admin: Bulk delete reports
    if (path === '/api/admin/reports/bulk-delete' && method === 'POST') {
      if (currentUser.role !== 'admin') {
        return sendJson(res, 403, { message: 'Akses khusus admin.' });
      }
      const body = await readJsonBody(req);
      const ids = Array.isArray(body.ids)
        ? body.ids.map(Number).filter((n) => Number.isInteger(n) && n > 0)
        : [];

      if (ids.length === 0) {
        return sendJson(res, 422, { message: 'Pilih minimal satu laporan untuk dihapus.' });
      }

      const deleted = await db.query(
        'DELETE FROM reports WHERE id = ANY($1::bigint[]) RETURNING id',
        [ids]
      );

      return sendJson(res, 200, {
        message: `${deleted.rowCount} laporan berhasil dihapus permanen.`,
        deleted_count: deleted.rowCount,
      });
    }

    // 12. Admin: Delete report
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

    // 13. Admin: List registered users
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
        `SELECT u.id, u.name, u.nim, u.email, u.role, u.created_at,
                COUNT(r.id)::int AS reports_count
         FROM users u
         LEFT JOIN reports r ON r.user_id = u.id
         ${whereClause ? 'WHERE u.name ILIKE $1 OR u.email ILIKE $1 OR u.nim ILIKE $1' : ''}
         GROUP BY u.id
         ORDER BY u.created_at DESC, u.id DESC`,
        values
      );

      return sendJson(res, 200, {
        message: 'Daftar akun pengguna berhasil diambil.',
        data: result.rows.map((u) => ({
          id: Number(u.id),
          name: u.name,
          nim: u.nim || null,
          email: u.email,
          role: u.role,
          reports_count: Number(u.reports_count || 0),
          created_at: u.created_at,
        })),
      });
    }

    // 14. Admin: Create new user (Admin with Email, or Mahasiswa with NIM/Email)
    if (path === '/api/admin/users' && method === 'POST') {
      if (currentUser.role !== 'admin') {
        return sendJson(res, 403, { message: 'Akses khusus admin.' });
      }
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const rawNim = String(body.nim || '').replace(/\s+/g, '');
      const rawEmail = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const role = String(body.role || 'admin').trim();

      if (!name || name.length > 255) {
        return sendJson(res, 422, { message: 'Nama lengkap wajib diisi.' });
      }
      if (!ROLES.includes(role)) {
        return sendJson(res, 422, { message: 'Peran pengguna tidak valid.' });
      }
      if (rawNim && !/^\d{6,20}$/.test(rawNim)) {
        return sendJson(res, 422, { message: 'NIM harus berupa angka 6 sampai 20 digit.' });
      }
      if (!rawNim && (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail))) {
        return sendJson(res, 422, { message: role === 'mahasiswa' ? 'NIM wajib diisi (6–20 digit angka).' : 'Format email tidak valid.' });
      }
      if (!password || password.length < 8) {
        return sendJson(res, 422, { message: 'Password minimal 8 karakter.' });
      }

      const finalNim = rawNim || null;
      const finalEmail = rawEmail || `${rawNim}@nim.silafas.ac.id`;

      if (finalNim) {
        const dupNim = await db.query('SELECT id FROM users WHERE nim = $1 LIMIT 1', [finalNim]);
        if (dupNim.rows.length > 0) {
          return sendJson(res, 422, { message: 'NIM sudah terdaftar di sistem.' });
        }
      }
      const dup = await db.query('SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1', [finalEmail]);
      if (dup.rows.length > 0) {
        return sendJson(res, 422, { message: 'Email sudah terdaftar di sistem.' });
      }

      const hash = await bcrypt.hash(password, 10);
      const inserted = await db.query(
        `INSERT INTO users (name, nim, email, password, role, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
         RETURNING id, name, nim, email, role, created_at`,
        [name, finalNim, finalEmail, hash, role]
      );
      const u = inserted.rows[0];
      return sendJson(res, 201, {
        message: `Akun ${role === 'admin' ? 'Admin' : 'Mahasiswa'} berhasil ditambahkan.`,
        data: {
          id: Number(u.id),
          name: u.name,
          nim: u.nim || null,
          email: u.email,
          role: u.role,
          reports_count: 0,
          created_at: u.created_at,
        },
      });
    }

    // 15. Admin: Update user role
    const adminUserRoleMatch = path.match(/^\/api\/admin\/users\/(\d+)\/role$/);
    if (adminUserRoleMatch && method === 'PATCH') {
      if (currentUser.role !== 'admin') {
        return sendJson(res, 403, { message: 'Akses khusus admin.' });
      }
      const userId = Number(adminUserRoleMatch[1]);
      if (userId === currentUser.id) {
        return sendJson(res, 422, { message: 'Anda tidak dapat mengubah peran akun sendiri.' });
      }

      const body = await readJsonBody(req);
      const role = String(body.role || '').trim();
      if (!ROLES.includes(role)) {
        return sendJson(res, 422, { message: 'Peran pengguna tidak valid.' });
      }

      const updated = await db.query(
        `UPDATE users SET role = $1, updated_at = NOW() WHERE id = $2
         RETURNING id, name, email, role, created_at`,
        [role, userId]
      );
      if (updated.rows.length === 0) {
        return sendJson(res, 404, { message: 'Akun pengguna tidak ditemukan.' });
      }
      const u = updated.rows[0];
      return sendJson(res, 200, {
        message: `Peran ${u.name} berhasil diubah menjadi ${role === 'admin' ? 'Admin' : 'Mahasiswa'}.`,
        data: {
          id: Number(u.id),
          name: u.name,
          email: u.email,
          role: u.role,
          created_at: u.created_at,
        },
      });
    }

    // 15b. Admin: Reset another user's password
    const adminUserPasswordMatch = path.match(/^\/api\/admin\/users\/(\d+)\/password$/);
    if (adminUserPasswordMatch && method === 'PATCH') {
      if (currentUser.role !== 'admin') {
        return sendJson(res, 403, { message: 'Akses khusus admin.' });
      }
      const userId = Number(adminUserPasswordMatch[1]);
      if (userId === currentUser.id) {
        return sendJson(res, 422, { message: 'Gunakan halaman Profil & Sandi untuk mengubah kata sandi akun sendiri.' });
      }

      const body = await readJsonBody(req);
      const newPassword = String(body.password || '');
      if (!newPassword || newPassword.length < 8) {
        return sendJson(res, 422, { message: 'Kata sandi baru minimal 8 karakter.' });
      }

      const hash = await bcrypt.hash(newPassword, 10);
      const updated = await db.query(
        'UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2 RETURNING id, name',
        [hash, userId]
      );
      if (updated.rows.length === 0) {
        return sendJson(res, 404, { message: 'Akun pengguna tidak ditemukan.' });
      }

      // Revoke existing sessions so user signs in cleanly with the new password
      await db.query('DELETE FROM personal_access_tokens WHERE tokenable_id = $1', [userId]);

      return sendJson(res, 200, {
        message: `Kata sandi untuk ${updated.rows[0].name} berhasil direset.`,
      });
    }

    // 16. Admin: Delete user account (cannot delete self)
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
