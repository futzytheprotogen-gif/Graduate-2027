import crypto from 'node:crypto';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import session from 'express-session';
import { rateLimit } from 'express-rate-limit';
import multer from 'multer';
import mysql from 'mysql2/promise';
import { v2 as cloudinary } from 'cloudinary';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(projectRoot, '.env.local') });

const app = express();
const isProduction = process.env.NODE_ENV === 'production';
if (isProduction) app.set('trust proxy', 1);
const configuredPassword = process.env.EDITOR_PASSWORD?.trim();
const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const hasTidbConfig = Boolean(
  process.env.TIDB_HOST &&
    process.env.TIDB_USER &&
    process.env.TIDB_PASSWORD &&
    process.env.TIDB_DATABASE
);
const pool = hasTidbConfig
  ? mysql.createPool({
      host: process.env.TIDB_HOST,
      port: Number(process.env.TIDB_PORT) || 4000,
      user: process.env.TIDB_USER,
      password: process.env.TIDB_PASSWORD,
      database: process.env.TIDB_DATABASE,
      ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
      waitForConnections: true,
      connectionLimit: 5,
      enableKeepAlive: true,
    })
  : null;
const hasCloudinaryConfig = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
);

if (hasCloudinaryConfig) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(
  session({
    name: 'arsip_editor_session',
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'strict',
      secure: isProduction,
      maxAge: 8 * 60 * 60 * 1000,
    },
  })
);

const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Terlalu banyak percobaan login. Coba lagi beberapa saat.' },
});
const publicWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Terlalu banyak permintaan. Coba lagi beberapa saat.' },
});
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (/^(image|video)\//i.test(file.mimetype)) {
      callback(null, true);
      return;
    }
    const error = new Error('File harus berupa gambar atau video.');
    error.code = 'UPLOAD_INVALID';
    error.status = 400;
    callback(error);
  },
});

const requireEditor = (req, res, next) => {
  if (req.session.isEditor !== true) {
    res.status(401).json({ code: 'EDITOR_AUTH_REQUIRED', error: 'Silakan masuk sebagai editor.' });
    return;
  }
  next();
};

const requireDatabase = (_req, res, next) => {
  if (!pool) {
    res.status(503).json({
      code: 'TIDB_NOT_CONFIGURED',
      error: 'TiDB belum dikonfigurasi. Isi variabel TIDB_* di .env.local.',
    });
    return;
  }
  const continueWhenReady = () => {
    if (!databaseReady) {
      res.status(503).json({
        code: 'TIDB_UNAVAILABLE',
        error: 'TiDB belum siap. Periksa konfigurasi dan koneksi database.',
      });
      return;
    }
    next();
  };
  if (databaseReady) {
    next();
    return;
  }
  if (!databaseInitialization) {
    continueWhenReady();
    return;
  }
  void databaseInitialization.then(continueWhenReady);
};

const formatIndonesianDate = (date) =>
  new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
const formatIndonesianDateTime = (date) =>
  new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
const createPlaceholder = (label, sublabel) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="#151517"/><rect x="36" y="36" width="1128" height="728" fill="none" stroke="rgba(255,255,255,0.09)" stroke-width="2"/><line x1="600" y1="300" x2="600" y2="335" stroke="#c8b28e" stroke-opacity="0.5" stroke-width="1"/><text x="600" y="385" fill="#c8b28e" font-family="Georgia, serif" font-size="34" text-anchor="middle" letter-spacing="2">${label}</text><text x="600" y="430" fill="#8c877d" font-family="sans-serif" font-size="16" text-anchor="middle" letter-spacing="1">${sublabel}</text><text x="600" y="495" fill="#5a564e" font-family="sans-serif" font-size="12" text-anchor="middle" letter-spacing="3">SLOT ARSIP — DAPAT DIUBAH OLEH EDITOR</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};
const defaultMemories = [
  {
    id: 'mem-1',
    title: 'Bimbingan Sejak Hari Pertama',
    date: '18 Juli 2023',
    chapter: 'Bab I: Pertemuan Pertama',
    type: 'photo',
    src: createPlaceholder('Bab I — Hari Pertama', 'Ruang kelas yang masih asing'),
    caption: 'Di hari-hari awal yang masih asing, keramahan dan arahan Bapak/Ibu membuat kami berani melangkah.',
    isPlaceholder: true,
    createdAt: 1700000001000,
  },
  {
    id: 'mem-2',
    title: 'Nasihat di Sela Pelajaran',
    date: '04 November 2023',
    chapter: 'Bab II: Tawa di Sela Jam Kosong',
    type: 'photo',
    src: createPlaceholder('Bab II — Koridor Sore', 'Menunggu hujan reda bersama'),
    caption: 'Di antara pelajaran dan tawa di kelas, selalu ada pesan sederhana yang kelak kami pahami maknanya.',
    isPlaceholder: true,
    createdAt: 1700000002000,
  },
  {
    id: 'mem-3',
    title: 'Kesempatan untuk Bertumbuh',
    date: '12 Maret 2024',
    chapter: 'Bab III: Lelah yang Tak Terucap',
    type: 'photo',
    src: createPlaceholder('Bab III — Meja Belajar', 'Sisa lelah yang terbayar'),
    caption: 'Terima kasih telah memberi kami ruang untuk mencoba, membuat kesalahan, lalu belajar kembali dengan percaya diri.',
    isPlaceholder: true,
    createdAt: 1700000003000,
  },
  {
    id: 'mem-4',
    title: 'Bekal untuk Langkah Berikutnya',
    date: '20 Mei 2025',
    chapter: 'Bab IV: Hari Terakhir',
    type: 'photo',
    src: createPlaceholder('Bab IV — Foto Terakhir', 'Senyum di penghujung masa'),
    caption: 'Kami mungkin telah lulus dari sekolah, tapi nilai dan ketulusan Bapak/Ibu akan ikut kami bawa.',
    isPlaceholder: true,
    createdAt: 1700000004000,
  },
];
const defaultMessages = [
  {
    id: 'msg-1',
    author: 'Angkatan 2025',
    message: 'Untuk seluruh Bapak dan Ibu Guru, terima kasih telah sabar membimbing, mengingatkan, dan percaya pada kami. Banyak pelajaran terbaik justru kami bawa dari sikap dan ketulusan Bapak/Ibu.',
    createdAt: '20 Mei 2025',
    timestamp: 1747720000000,
  },
  {
    id: 'msg-2',
    author: 'Murid-Murid yang Telah Lulus',
    message: 'Setiap nasihat, kesempatan kedua, dan perhatian kecil dari Bapak/Ibu menjadi bekal kami setelah lulus. Semoga kebaikan itu kembali kepada Bapak/Ibu dalam banyak bentuk.',
    createdAt: '21 Mei 2025',
    timestamp: 1747806400000,
  },
];
const chapterNames = defaultMemories.map((memory) => memory.chapter);
const defaultChapterCovers = defaultMemories.map(({ chapter, src }) => ({ chapter, src }));
const defaultTrack = { id: 'random', title: 'Acak', mode: 'random' };

const listAudioTracks = async () => {
  let entries;
  try {
    entries = await readdir(path.join(projectRoot, 'public', 'audio'), { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  const supportedExtensions = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac']);
  const files = entries.filter(
    (entry) => entry.isFile() && supportedExtensions.has(path.extname(entry.name).toLowerCase())
  );
  const tracks = await Promise.all(files.map(async (file) => {
    const filePath = path.join(projectRoot, 'public', 'audio', file.name);
    const details = await stat(filePath);
    return {
      id: file.name,
      judul: path.parse(file.name).name,
      url: `/audio/${encodeURIComponent(file.name)}`,
      signature: `${details.size}:${details.mtimeMs}`,
      modifiedAt: details.mtimeMs,
    };
  }));
  return tracks.sort((a, b) => b.modifiedAt - a.modifiedAt || a.id.localeCompare(b.id));
};

const normalizeTrackSetting = (track, audioTracks = []) => {
  if (track?.id === 'random' && track.mode === 'random') return defaultTrack;
  if (track?.mode === 'local') {
    const savedTrack = audioTracks.find((audioTrack) => audioTrack.id === track.id);
    if (savedTrack) {
      return { id: savedTrack.id, title: savedTrack.judul, mode: 'local', src: savedTrack.url };
    }

    const legacyIndex = ['lagu1', 'lagu2', 'lagu3'].indexOf(track.id);
    if (legacyIndex !== -1 && audioTracks[legacyIndex]) {
      const legacyTrack = audioTracks[legacyIndex];
      return {
        id: legacyTrack.id,
        title: legacyTrack.judul,
        mode: 'local',
        src: legacyTrack.url,
      };
    }
  }
  return defaultTrack;
};

let databaseReady = false;
let databaseInitialization = null;
const initializeDatabase = async () => {
  if (!pool) return;

  await pool.query(`CREATE TABLE IF NOT EXISTS memories (
    id VARCHAR(36) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    memory_date VARCHAR(100) NOT NULL,
    chapter VARCHAR(100) NOT NULL,
    media_type VARCHAR(10) NOT NULL,
    src TEXT NOT NULL,
    caption TEXT NOT NULL,
    is_placeholder TINYINT(1) NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL,
    cloudinary_public_id VARCHAR(255) NULL,
    cloudinary_resource_type VARCHAR(20) NULL
  ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await pool.query(`CREATE TABLE IF NOT EXISTS chapter_covers (
    chapter VARCHAR(100) PRIMARY KEY,
    src TEXT NOT NULL,
    cloudinary_public_id VARCHAR(255) NULL,
    cloudinary_resource_type VARCHAR(20) NULL,
    updated_at BIGINT NOT NULL
  ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await pool.query(`CREATE TABLE IF NOT EXISTS guest_messages (
    id VARCHAR(36) PRIMARY KEY,
    author VARCHAR(100) NOT NULL,
    message TEXT NOT NULL,
    created_at VARCHAR(100) NOT NULL,
    timestamp BIGINT NOT NULL
  ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await pool.query(`CREATE TABLE IF NOT EXISTS visitor_logs (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    entered_at VARCHAR(100) NOT NULL,
    timestamp BIGINT NOT NULL,
    device VARCHAR(80) NOT NULL,
    left_message TINYINT(1) NOT NULL DEFAULT 0
  ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await pool.query(`CREATE TABLE IF NOT EXISTS app_settings (
    setting_key VARCHAR(100) PRIMARY KEY,
    setting_value JSON NOT NULL
  ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  for (const cover of defaultChapterCovers) {
    await pool.execute(
      'INSERT IGNORE INTO chapter_covers (chapter, src, updated_at) VALUES (?, ?, ?)',
      [cover.chapter, cover.src, Date.now()]
    );
  }

  const [seedMarkers] = await pool.execute(
    'SELECT setting_key FROM app_settings WHERE setting_key = ?',
    ['archive_defaults_seeded']
  );
  if (seedMarkers.length === 0) {
    const [memoryRows] = await pool.query('SELECT COUNT(*) AS count FROM memories');
    if (Number(memoryRows[0].count) === 0) {
      for (const memory of defaultMemories) {
        await pool.execute(
          `INSERT IGNORE INTO memories
            (id, title, memory_date, chapter, media_type, src, caption, is_placeholder, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            memory.id,
            memory.title,
            memory.date,
            memory.chapter,
            memory.type,
            memory.src,
            memory.caption,
            1,
            memory.createdAt,
          ]
        );
      }
    }
    const [messageRows] = await pool.query('SELECT COUNT(*) AS count FROM guest_messages');
    if (Number(messageRows[0].count) === 0) {
      for (const message of defaultMessages) {
        await pool.execute(
          `INSERT IGNORE INTO guest_messages (id, author, message, created_at, timestamp)
           VALUES (?, ?, ?, ?, ?)`,
          [message.id, message.author, message.message, message.createdAt, message.timestamp]
        );
      }
    }
    await pool.execute(
      'INSERT IGNORE INTO app_settings (setting_key, setting_value) VALUES (?, ?)',
      ['archive_defaults_seeded', JSON.stringify(true)]
    );
  }
  const legacyMemorySeeds = [
    [
      'mem-1',
      'Bangku Paling Belakang',
      'Kita duduk berdekatan tanpa menyangka nama-nama ini akan menjadi rumah kedua.',
      'Bimbingan Sejak Hari Pertama',
      'Di hari-hari awal yang masih asing, keramahan dan arahan Bapak/Ibu membuat kami berani melangkah.',
    ],
    [
      'mem-2',
      'Hujan Sore di Koridor',
      'Tidak ada yang terburu-buru pulang. Cukup segelas teh hangat dan cerita yang tak pernah selesai.',
      'Nasihat di Sela Pelajaran',
      'Di antara pelajaran dan tawa di kelas, selalu ada pesan sederhana yang kelak kami pahami maknanya.',
    ],
    [
      'mem-3',
      'Catatan Tengah Malam',
      'Ada banyak lelah yang disembunyikan di balik tawa, namun kita tetap memilih bertahan sampai selesai.',
      'Kesempatan untuk Bertumbuh',
      'Terima kasih telah memberi kami ruang untuk mencoba, membuat kesalahan, lalu belajar kembali dengan percaya diri.',
    ],
    [
      'mem-4',
      'Rekaman Terakhir Sebelum Berpisah',
      'Ternyata hari terakhir tidak terasa ramai; ia terasa sunyi, seperti menunda detik agar tak segera lewat.',
      'Bekal untuk Langkah Berikutnya',
      'Kami mungkin telah lulus dari sekolah, tapi nilai dan ketulusan Bapak/Ibu akan ikut kami bawa.',
    ],
  ];
  for (const [id, oldTitle, oldCaption, title, caption] of legacyMemorySeeds) {
    await pool.execute(
      `UPDATE memories SET title = ?, caption = ?
       WHERE id = ? AND is_placeholder = 1 AND title = ? AND caption = ?`,
      [title, caption, id, oldTitle, oldCaption]
    );
  }
  const legacyMessageSeeds = [
    [
      'msg-1',
      'Nadia Larasati',
      'Kalau suatu hari kita sama-sama sibuk dan lupa tanggal pertemuan pertama kita, buka halaman ini lagi ya.',
      'Angkatan 2025',
      'Untuk seluruh Bapak dan Ibu Guru, terima kasih telah sabar membimbing, mengingatkan, dan percaya pada kami. Banyak pelajaran terbaik justru kami bawa dari sikap dan ketulusan Bapak/Ibu.',
    ],
    [
      'msg-2',
      'Raka Pratama',
      'Terima kasih sudah tidak pergi saat keadaan paling berantakan. Sampai jumpa di versi terbaik kita masing-masing.',
      'Murid-Murid yang Telah Lulus',
      'Setiap nasihat, kesempatan kedua, dan perhatian kecil dari Bapak/Ibu menjadi bekal kami setelah lulus. Semoga kebaikan itu kembali kepada Bapak/Ibu dalam banyak bentuk.',
    ],
  ];
  for (const [id, oldAuthor, oldMessage, author, message] of legacyMessageSeeds) {
    await pool.execute(
      'UPDATE guest_messages SET author = ?, message = ? WHERE id = ? AND author = ? AND message = ?',
      [author, message, id, oldAuthor, oldMessage]
    );
  }
  await pool.execute('INSERT IGNORE INTO app_settings (setting_key, setting_value) VALUES (?, ?)', [
    'track',
    JSON.stringify(defaultTrack),
  ]);
};

const toMemory = (row) => ({
  id: row.id,
  title: row.title,
  date: row.memory_date,
  chapter: row.chapter,
  type: row.media_type,
  src: row.src,
  caption: row.caption,
  isPlaceholder: Boolean(row.is_placeholder),
  createdAt: Number(row.created_at),
  publicId: row.cloudinary_public_id || undefined,
  resourceType: row.cloudinary_resource_type || undefined,
});
const toChapterCover = (row) => ({
  chapter: row.chapter,
  src: row.src,
  publicId: row.cloudinary_public_id || undefined,
  resourceType: row.cloudinary_resource_type || undefined,
  updatedAt: Number(row.updated_at),
});
const toMessage = (row) => ({
  id: row.id,
  author: row.author,
  message: row.message,
  createdAt: row.created_at,
  timestamp: Number(row.timestamp),
});
const toVisitor = (row) => ({
  id: row.id,
  name: row.name,
  enteredAt: row.entered_at,
  timestamp: Number(row.timestamp),
  device: row.device,
  leftMessage: Boolean(row.left_message),
});
const uploadToCloudinary = (file) =>
  new Promise((resolve, reject) => {
    if (!hasCloudinaryConfig) {
      const error = new Error('Cloudinary belum dikonfigurasi. Isi CLOUDINARY_* di .env.local.');
      error.code = 'CLOUDINARY_NOT_CONFIGURED';
      error.status = 503;
      reject(error);
      return;
    }
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: process.env.CLOUDINARY_FOLDER || 'graduation-archive',
        resource_type: 'auto',
        public_id: crypto.randomUUID(),
        overwrite: false,
      },
      (error, result) => {
        if (error) {
          error.code = 'CLOUDINARY_UPLOAD_FAILED';
          error.status = 502;
          reject(error);
          return;
        }
        resolve(result);
      }
    );
    stream.end(file.buffer);
  });
const validateMemoryInput = (body) => {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const date = typeof body.date === 'string' ? body.date.trim() : '';
  const type = ['photo', 'video', 'link'].includes(body.type) ? body.type : '';
  const caption = typeof body.caption === 'string' ? body.caption.trim() : '';
  const src = typeof body.src === 'string' ? body.src.trim() : '';
  if (!title || title.length > 255 || !type) {
    const error = new Error('Judul dan jenis media wajib diisi dengan benar.');
    error.status = 400;
    throw error;
  }
  if (date.length > 100 || caption.length > 5000 || src.length > 5000) {
    const error = new Error('Panjang tanggal, keterangan, atau URL melewati batas.');
    error.status = 400;
    throw error;
  }
  return {
    title,
    date: date || formatIndonesianDate(new Date()),
    chapter: 'Galeri',
    type,
    caption: caption || 'Sebuah kenangan yang layak disimpan.',
    src,
  };
};

app.get('/api/editor/session', (req, res) => {
  res.json({ authenticated: req.session.isEditor === true });
});

app.post('/api/editor/login', loginLimiter, (req, res, next) => {
  if (!configuredPassword) {
    res.status(503).json({
      code: 'EDITOR_PASSWORD_NOT_CONFIGURED',
      error: 'Login editor belum dikonfigurasi. Isi EDITOR_PASSWORD di .env.local.',
    });
    return;
  }

  const submittedPassword = Buffer.from(
    typeof req.body?.password === 'string' ? req.body.password : '',
    'utf8'
  );
  const expectedPassword = Buffer.from(configuredPassword, 'utf8');
  const isValid =
    submittedPassword.length === expectedPassword.length &&
    crypto.timingSafeEqual(submittedPassword, expectedPassword);

  if (!isValid) {
    res.status(401).json({ error: 'Password editor tidak cocok.' });
    return;
  }

  req.session.regenerate((error) => {
    if (error) {
      next(error);
      return;
    }

    req.session.isEditor = true;
    req.session.save((saveError) => {
      if (saveError) {
        next(saveError);
        return;
      }
      res.json({ authenticated: true });
    });
  });
});

app.post('/api/editor/logout', (req, res, next) => {
  req.session.destroy((error) => {
    if (error) {
      next(error);
      return;
    }
    res.clearCookie('arsip_editor_session', {
      httpOnly: true,
      sameSite: 'strict',
      secure: isProduction,
    });
    res.status(204).end();
  });
});

app.get('/api/audio-tracks', asyncHandler(async (_req, res) => {
  const tracks = await listAudioTracks();
  res.set('Cache-Control', 'no-store');
  res.json({ tracks });
}));

app.put(
  '/api/chapter-covers',
  requireEditor,
  requireDatabase,
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const chapter = typeof req.body?.chapter === 'string' ? req.body.chapter.trim() : '';
    if (!chapterNames.includes(chapter)) {
      res.status(400).json({ error: 'Bab yang dipilih tidak valid.' });
      return;
    }
    if (req.file && !req.file.mimetype.startsWith('image/')) {
      res.status(400).json({ error: 'Foto sampul bab harus berupa gambar.' });
      return;
    }

    const [existingRows] = await pool.execute(
      'SELECT * FROM chapter_covers WHERE chapter = ?',
      [chapter]
    );
    let src = typeof req.body?.src === 'string' ? req.body.src.trim() : '';
    let publicId = null;
    let resourceType = null;
    if (req.file) {
      const cloudResult = await uploadToCloudinary(req.file);
      src = cloudResult.secure_url;
      publicId = cloudResult.public_id;
      resourceType = cloudResult.resource_type;
    } else {
      let parsedUrl;
      try {
        parsedUrl = new URL(src);
      } catch {
        res.status(400).json({ error: 'Masukkan URL gambar yang valid atau unggah file gambar.' });
        return;
      }
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        res.status(400).json({ error: 'URL foto harus menggunakan HTTP atau HTTPS.' });
        return;
      }
      if (existingRows[0]?.src === src) {
        publicId = existingRows[0].cloudinary_public_id || null;
        resourceType = existingRows[0].cloudinary_resource_type || null;
      }
    }

    await pool.execute(
      `INSERT INTO chapter_covers
        (chapter, src, cloudinary_public_id, cloudinary_resource_type, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        src = VALUES(src),
        cloudinary_public_id = VALUES(cloudinary_public_id),
        cloudinary_resource_type = VALUES(cloudinary_resource_type),
        updated_at = VALUES(updated_at)`,
      [chapter, src, publicId, resourceType, Date.now()]
    );

    let warning;
    const previousCover = existingRows[0];
    if (
      previousCover?.cloudinary_public_id &&
      previousCover.cloudinary_public_id !== publicId
    ) {
      if (!hasCloudinaryConfig) {
        warning = 'Sampul baru tersimpan, tetapi konfigurasi Cloudinary tidak tersedia untuk menghapus aset lama.';
      } else {
        try {
          const result = await cloudinary.uploader.destroy(previousCover.cloudinary_public_id, {
            resource_type: previousCover.cloudinary_resource_type || 'image',
          });
          if (result.result !== 'ok' && result.result !== 'not found') {
            warning = 'Sampul baru tersimpan, tetapi aset lama gagal dihapus dari Cloudinary.';
          }
        } catch (error) {
          console.error('Gagal menghapus sampul lama dari Cloudinary:', error);
          warning = 'Sampul baru tersimpan, tetapi aset lama gagal dihapus dari Cloudinary.';
        }
      }
    }

    const [savedRows] = await pool.execute(
      'SELECT * FROM chapter_covers WHERE chapter = ?',
      [chapter]
    );
    res.json({ cover: toChapterCover(savedRows[0]), warning });
  })
);

app.get('/api/archive', requireDatabase, asyncHandler(async (_req, res) => {
  const [memoryRows] = await pool.query('SELECT * FROM memories ORDER BY created_at DESC');
  const [messageRows] = await pool.query('SELECT * FROM guest_messages ORDER BY timestamp DESC');
  const [chapterCoverRows] = await pool.query('SELECT * FROM chapter_covers');
  const [settingRows] = await pool.execute(
    'SELECT setting_value FROM app_settings WHERE setting_key = ?',
    ['track']
  );
  const trackValue = settingRows[0]?.setting_value;
  const storedTrack = typeof trackValue === 'string' ? JSON.parse(trackValue) : trackValue;
  const audioTracks = await listAudioTracks();
  const track = normalizeTrackSetting(storedTrack, audioTracks);
  if (JSON.stringify(track) !== JSON.stringify(storedTrack)) {
    await pool.execute(
      `INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
      ['track', JSON.stringify(track)]
    );
  }
  res.json({
    memories: memoryRows.map(toMemory),
    chapterCovers: chapterCoverRows.map(toChapterCover),
    messages: messageRows.map(toMessage),
    track,
  });
}));

app.get('/api/visitors', requireEditor, requireDatabase, asyncHandler(async (_req, res) => {
  const [rows] = await pool.query('SELECT * FROM visitor_logs ORDER BY timestamp DESC');
  res.json(rows.map(toVisitor));
}));

app.post('/api/visitors', publicWriteLimiter, requireDatabase, asyncHandler(async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const device = typeof req.body?.device === 'string' ? req.body.device.trim() : '';
  if (!name || name.length > 100 || device.length > 80) {
    res.status(400).json({ error: 'Nama atau informasi perangkat tidak valid.' });
    return;
  }
  const now = new Date();
  const visitor = {
    id: crypto.randomUUID(),
    name,
    enteredAt: formatIndonesianDateTime(now),
    timestamp: now.getTime(),
    device: device || 'Perangkat Web',
    leftMessage: false,
  };
  await pool.execute(
    `INSERT INTO visitor_logs (id, name, entered_at, timestamp, device, left_message)
     VALUES (?, ?, ?, ?, ?, 0)`,
    [visitor.id, visitor.name, visitor.enteredAt, visitor.timestamp, visitor.device]
  );
  res.status(201).json(visitor);
}));

app.delete('/api/visitors/:id', requireEditor, requireDatabase, asyncHandler(async (req, res) => {
  await pool.execute('DELETE FROM visitor_logs WHERE id = ?', [req.params.id]);
  res.status(204).end();
}));

app.post('/api/messages', publicWriteLimiter, requireDatabase, asyncHandler(async (req, res) => {
  const author = typeof req.body?.author === 'string' ? req.body.author.trim() : '';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const visitorId = typeof req.body?.visitorId === 'string' ? req.body.visitorId : null;
  if (!author || author.length > 100 || !message || message.length > 5000) {
    res.status(400).json({ error: 'Nama atau isi pesan tidak valid.' });
    return;
  }
  const now = new Date();
  const entry = {
    id: crypto.randomUUID(),
    author,
    message,
    createdAt: formatIndonesianDate(now),
    timestamp: now.getTime(),
  };
  await pool.execute(
    'INSERT INTO guest_messages (id, author, message, created_at, timestamp) VALUES (?, ?, ?, ?, ?)',
    [entry.id, entry.author, entry.message, entry.createdAt, entry.timestamp]
  );
  if (visitorId) {
    await pool.execute('UPDATE visitor_logs SET left_message = 1 WHERE id = ?', [visitorId]);
  }
  res.status(201).json(entry);
}));

app.delete('/api/messages/:id', requireEditor, requireDatabase, asyncHandler(async (req, res) => {
  await pool.execute('DELETE FROM guest_messages WHERE id = ?', [req.params.id]);
  res.status(204).end();
}));

app.put('/api/messages/:id', requireEditor, requireDatabase, asyncHandler(async (req, res) => {
  const author = typeof req.body?.author === 'string' ? req.body.author.trim() : '';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!author || author.length > 100 || !message || message.length > 5000) {
    res.status(400).json({ error: 'Nama atau isi pesan tidak valid.' });
    return;
  }
  const [existingRows] = await pool.execute(
    'SELECT id FROM guest_messages WHERE id = ?',
    [req.params.id]
  );
  if (existingRows.length === 0) {
    res.status(404).json({ error: 'Pesan tidak ditemukan.' });
    return;
  }
  await pool.execute(
    'UPDATE guest_messages SET author = ?, message = ? WHERE id = ?',
    [author, message, req.params.id]
  );
  const [updatedRows] = await pool.execute(
    'SELECT * FROM guest_messages WHERE id = ?',
    [req.params.id]
  );
  res.json(toMessage(updatedRows[0]));
}));

app.post(
  '/api/memories',
  requireEditor,
  requireDatabase,
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const input = validateMemoryInput(req.body);
    let src = input.src;
    let publicId = null;
    let resourceType = null;
    if (req.file) {
      const cloudResult = await uploadToCloudinary(req.file);
      src = cloudResult.secure_url;
      publicId = cloudResult.public_id;
      resourceType = cloudResult.resource_type;
      input.type = req.file.mimetype.startsWith('video/') ? 'video' : 'photo';
    }
    if (!src) {
      res.status(400).json({ error: 'Pilih file media atau masukkan URL.' });
      return;
    }
    const memory = {
      id: crypto.randomUUID(),
      ...input,
      src,
      isPlaceholder: false,
      createdAt: Date.now(),
      publicId: publicId || undefined,
      resourceType: resourceType || undefined,
    };
    await pool.execute(
      `INSERT INTO memories
        (id, title, memory_date, chapter, media_type, src, caption, is_placeholder, created_at,
         cloudinary_public_id, cloudinary_resource_type)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
      [
        memory.id,
        memory.title,
        memory.date,
        memory.chapter,
        memory.type,
        memory.src,
        memory.caption,
        memory.createdAt,
        publicId,
        resourceType,
      ]
    );
    res.status(201).json(memory);
  })
);

app.put(
  '/api/memories/:id',
  requireEditor,
  requireDatabase,
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const [existingRows] = await pool.execute('SELECT * FROM memories WHERE id = ?', [req.params.id]);
    if (existingRows.length === 0) {
      res.status(404).json({ error: 'Momen tidak ditemukan.' });
      return;
    }
    const existing = toMemory(existingRows[0]);
    const input = validateMemoryInput(req.body);
    let src = input.src || existing.src;
    let publicId = existing.publicId || null;
    let resourceType = existing.resourceType || null;
    let uploadedMedia = null;
    if (req.file) {
      uploadedMedia = await uploadToCloudinary(req.file);
      src = uploadedMedia.secure_url;
      publicId = uploadedMedia.public_id;
      resourceType = uploadedMedia.resource_type;
      input.type = req.file.mimetype.startsWith('video/') ? 'video' : 'photo';
    } else if (input.src && input.src !== existing.src) {
      publicId = null;
      resourceType = null;
    }
    const memory = {
      id: existing.id,
      ...input,
      src,
      isPlaceholder: false,
      createdAt: existing.createdAt,
      publicId: publicId || undefined,
      resourceType: resourceType || undefined,
    };
    try {
      await pool.execute(
        `UPDATE memories SET title = ?, memory_date = ?, chapter = ?, media_type = ?, src = ?,
          caption = ?, is_placeholder = 0, cloudinary_public_id = ?, cloudinary_resource_type = ?
         WHERE id = ?`,
        [
          memory.title,
          memory.date,
          memory.chapter,
          memory.type,
          memory.src,
          memory.caption,
          publicId,
          resourceType,
          memory.id,
        ]
      );
    } catch (error) {
      if (uploadedMedia) {
        await cloudinary.uploader.destroy(uploadedMedia.public_id, {
          resource_type: uploadedMedia.resource_type,
        });
      }
      throw error;
    }
    if (existing.publicId && existing.publicId !== publicId) {
      try {
        await cloudinary.uploader.destroy(existing.publicId, {
          resource_type: existing.resourceType || 'image',
        });
      } catch (error) {
        console.error('Gagal menghapus media lama dari Cloudinary:', error);
      }
    }
    res.json(memory);
  })
);

app.delete('/api/memories/:id', requireEditor, requireDatabase, asyncHandler(async (req, res) => {
  const [rows] = await pool.execute('SELECT * FROM memories WHERE id = ?', [req.params.id]);
  if (rows.length === 0) {
    res.status(404).json({ error: 'Momen tidak ditemukan.' });
    return;
  }
  const memory = toMemory(rows[0]);
  if (memory.publicId && hasCloudinaryConfig) {
    const result = await cloudinary.uploader.destroy(memory.publicId, {
      resource_type: memory.resourceType || 'image',
    });
    if (result.result !== 'ok' && result.result !== 'not found') {
      res.status(502).json({ code: 'CLOUDINARY_DELETE_FAILED', error: 'Media gagal dihapus dari Cloudinary.' });
      return;
    }
  }
  await pool.execute('DELETE FROM memories WHERE id = ?', [req.params.id]);
  res.status(204).end();
}));

app.put('/api/settings/track', requireEditor, requireDatabase, asyncHandler(async (req, res) => {
  const trackId = req.body?.track?.id;
  const audioTracks = await listAudioTracks();
  const selectedTrack = audioTracks.find((audioTrack) => audioTrack.id === trackId);
  const track = trackId === 'random'
    ? defaultTrack
    : selectedTrack
      ? {
          id: selectedTrack.id,
          title: selectedTrack.judul,
          mode: 'local',
          src: selectedTrack.url,
        }
      : null;
  if (!track) {
    res.status(400).json({ error: 'Pengaturan soundtrack tidak valid.' });
    return;
  }
  await pool.execute(
    `INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    ['track', JSON.stringify(track)]
  );
  res.json({ track });
}));

if (isProduction) {
  app.use(express.static(path.join(projectRoot, 'dist')));
  app.get('*', (_req, res) => res.sendFile(path.join(projectRoot, 'dist', 'index.html')));
}

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    const tooLarge = error.code === 'LIMIT_FILE_SIZE';
    res.status(tooLarge ? 413 : 400).json({
      code: tooLarge ? 'UPLOAD_TOO_LARGE' : 'UPLOAD_INVALID',
      error: tooLarge ? 'Ukuran file maksimal 50 MB.' : 'Unggahan media tidak valid.',
    });
    return;
  }
  console.error('Local backend error:', error);
  res.status(error.status || 500).json({
    code: error.code || 'SERVER_ERROR',
    error: error.status ? error.message : 'Terjadi kesalahan pada server lokal.',
  });
});

const port = Number(process.env.PORT) || (isProduction ? 4173 : 3001);
const host = isProduction ? '0.0.0.0' : '127.0.0.1';
const server = app.listen(port, host, () => {
  console.log(`Local backend listening on http://${host}:${port}`);
  if (!pool) {
    console.warn('TiDB belum dikonfigurasi; aplikasi tetap berjalan dengan penyimpanan browser lokal.');
  }
  if (!hasCloudinaryConfig) {
    console.warn('Cloudinary belum dikonfigurasi; unggahan file media belum tersedia.');
  }
  if (!configuredPassword) {
    console.warn('EDITOR_PASSWORD belum dikonfigurasi; situs pengunjung aktif, login editor dinonaktifkan.');
  }
});

if (pool) {
  databaseInitialization = initializeDatabase()
    .then(() => {
      databaseReady = true;
      console.log('TiDB terhubung dan skema arsip siap.');
    })
    .catch((error) => {
      console.error('Gagal menginisialisasi TiDB:', error.message);
    });
}

const closeServer = async () => {
  server.close();
  if (pool) await pool.end();
};
process.once('SIGINT', () => void closeServer().finally(() => process.exit(0)));
process.once('SIGTERM', () => void closeServer().finally(() => process.exit(0)));
