import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const DATA_DIR = path.join(__dirname, 'data');
const AUDIO_DIR = path.join(DATA_DIR, 'audio');
const INVITATIONS_FILE = path.join(DATA_DIR, 'invitations.json');
const DIST_DIR = path.join(__dirname, 'dist');
const PUBLIC_DIR = path.join(__dirname, 'public');

fs.mkdirSync(AUDIO_DIR, { recursive: true });

function readStore() {
  try {
    if (!fs.existsSync(INVITATIONS_FILE)) {
      return { invitations: {} };
    }
    const raw = fs.readFileSync(INVITATIONS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.invitations) {
      return { invitations: {} };
    }
    return parsed;
  } catch {
    return { invitations: {} };
  }
}

function writeStore(store) {
  const tmpFile = `${INVITATIONS_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, INVITATIONS_FILE);
}

function slugifyVietnamese(input) {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function sanitizeText(value, maxLen = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

app.use(express.json({ limit: '25mb' }));

// Static assets
if (fs.existsSync(PUBLIC_DIR)) {
  app.use(express.static(PUBLIC_DIR, { maxAge: '7d' }));
}
if (fs.existsSync(DIST_DIR)) {
  app.use(
    express.static(DIST_DIR, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    })
  );
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'hy-nhat-wedding-studio' });
});

// List saved invitations
app.get('/api/invitations', (_req, res) => {
  const store = readStore();
  const list = Object.values(store.invitations)
    .map((inv) => ({
      slug: inv.slug,
      groomName: inv.groomName,
      brideName: inv.brideName,
      eventDate: inv.eventDate,
      themeId: inv.themeId,
      updatedAt: inv.updatedAt,
      createdAt: inv.createdAt,
      hasCustomAudio: Boolean(inv.music && inv.music.audioUrl),
      musicTitle: inv.music?.title || '',
      rsvpCount: Array.isArray(inv.rsvps) ? inv.rsvps.length : 0,
      attendingGuests: Array.isArray(inv.rsvps)
        ? inv.rsvps
            .filter((r) => r.status === 'attending')
            .reduce((sum, r) => sum + (Number(r.guestCount) || 1), 0)
        : 0,
      wishCount: Array.isArray(inv.wishes) ? inv.wishes.length : 0,
    }))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  res.json({ invitations: list });
});

// Get single invitation by slug
app.get('/api/invitations/:slug', (req, res) => {
  const slug = slugifyVietnamese(req.params.slug);
  const store = readStore();
  const inv = store.invitations[slug];
  if (!inv) {
    return res.status(404).json({ error: 'Không tìm thấy thiệp cưới này.' });
  }
  return res.json({ invitation: inv });
});

// Create or update invitation
app.post('/api/invitations', (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ error: 'Dữ liệu thiệp không hợp lệ.' });
  }

  const groomName = sanitizeText(body.groomName, 80);
  const brideName = sanitizeText(body.brideName, 80);
  if (!groomName || !brideName) {
    return res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên Chú Rể và Cô Dâu.' });
  }

  const store = readStore();
  let slug = sanitizeText(body.slug, 64);
  slug = slugifyVietnamese(slug);
  if (!slug) {
    const base = slugifyVietnamese(`${groomName}-${brideName}`) || 'hy-nhat';
    const suffix = crypto.randomBytes(2).toString('hex');
    slug = `${base}-${suffix}`;
  }

  const existing = store.invitations[slug];
  const now = new Date().toISOString();

  const sanitizedInvitation = {
    ...body,
    slug,
    groomName,
    brideName,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    rsvps: Array.isArray(existing?.rsvps) ? existing.rsvps : Array.isArray(body.rsvps) ? body.rsvps : [],
    wishes:
      Array.isArray(existing?.wishes) && existing.wishes.length > 0
        ? existing.wishes
        : Array.isArray(body.wishes)
          ? body.wishes
          : [],
  };

  store.invitations[slug] = sanitizedInvitation;
  writeStore(store);

  return res.status(existing ? 200 : 201).json({
    invitation: sanitizedInvitation,
    sharePath: `/invite/${slug}`,
  });
});

// Delete invitation
app.delete('/api/invitations/:slug', (req, res) => {
  const slug = slugifyVietnamese(req.params.slug);
  const store = readStore();
  if (!store.invitations[slug]) {
    return res.status(404).json({ error: 'Không tìm thấy thiệp.' });
  }
  delete store.invitations[slug];
  writeStore(store);
  return res.json({ ok: true });
});

// Submit RSVP for an invitation
app.post('/api/invitations/:slug/rsvp', (req, res) => {
  const slug = slugifyVietnamese(req.params.slug);
  const store = readStore();
  const inv = store.invitations[slug];
  if (!inv) {
    return res.status(404).json({ error: 'Thiệp cưới chưa được xuất bản hoặc không tồn tại.' });
  }

  const guestName = sanitizeText(req.body?.guestName, 80);
  if (!guestName) {
    return res.status(400).json({ error: 'Vui lòng nhập họ tên của bạn.' });
  }

  const status = ['attending', 'declined', 'maybe'].includes(req.body?.status)
    ? req.body.status
    : 'attending';
  const side = ['groom', 'bride', 'both'].includes(req.body?.side) ? req.body.side : 'both';
  const guestCount = Math.min(10, Math.max(1, Number(req.body?.guestCount) || 1));
  const phone = sanitizeText(req.body?.phone, 24);
  const note = sanitizeText(req.body?.note, 300);

  const entry = {
    id: crypto.randomUUID(),
    guestName,
    phone,
    status,
    side,
    guestCount,
    note,
    createdAt: new Date().toISOString(),
  };

  inv.rsvps = [entry, ...(Array.isArray(inv.rsvps) ? inv.rsvps : [])].slice(0, 500);
  writeStore(store);

  return res.status(201).json({ rsvp: entry, totalRsvps: inv.rsvps.length });
});

// Submit Guestbook Wish
app.post('/api/invitations/:slug/wishes', (req, res) => {
  const slug = slugifyVietnamese(req.params.slug);
  const store = readStore();
  const inv = store.invitations[slug];
  if (!inv) {
    return res.status(404).json({ error: 'Thiệp cưới chưa được xuất bản hoặc không tồn tại.' });
  }

  const author = sanitizeText(req.body?.author, 80);
  const message = sanitizeText(req.body?.message, 450);
  const relation = sanitizeText(req.body?.relation, 50);

  if (!author || !message) {
    return res.status(400).json({ error: 'Vui lòng nhập tên và lời chúc.' });
  }

  const wish = {
    id: crypto.randomUUID(),
    author,
    relation: relation || 'Khách mời',
    message,
    createdAt: new Date().toISOString(),
  };

  inv.wishes = [wish, ...(Array.isArray(inv.wishes) ? inv.wishes : [])].slice(0, 300);
  writeStore(store);

  return res.status(201).json({ wish, wishes: inv.wishes });
});

// Upload trimmed/processed audio file (raw binary WAV/MP3/OGG/WebM)
app.post(
  '/api/audio',
  express.raw({ type: ['audio/wav', 'audio/mpeg', 'audio/ogg', 'audio/webm', 'application/octet-stream'], limit: '18mb' }),
  (req, res) => {
    try {
      const buffer = req.body;
      if (!Buffer.isBuffer(buffer) || buffer.length < 44) {
        return res.status(400).json({ error: 'Tệp âm thanh trống hoặc không hợp lệ.' });
      }

      const contentType = String(req.headers['content-type'] || 'audio/wav').split(';')[0].trim();
      const extMap = {
        'audio/wav': 'wav',
        'audio/mpeg': 'mp3',
        'audio/ogg': 'ogg',
        'audio/webm': 'webm',
      };
      const ext = extMap[contentType] || 'wav';
      const audioId = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
      const filename = `${audioId}.${ext}`;
      const filePath = path.join(AUDIO_DIR, filename);

      fs.writeFileSync(filePath, buffer);

      return res.status(201).json({
        audioId: filename,
        url: `/api/audio/${filename}`,
        sizeBytes: buffer.length,
        contentType,
      });
    } catch (err) {
      console.error('Audio upload failed:', err);
      return res.status(500).json({ error: 'Không thể lưu đoạn nhạc đã cắt.' });
    }
  }
);

// Stream saved audio with full Range support for smooth mobile/desktop seeking & looping
app.get('/api/audio/:filename', (req, res) => {
  const safeName = path.basename(req.params.filename || '');
  if (!/^[a-zA-Z0-9._-]+$/.test(safeName)) {
    return res.status(400).json({ error: 'Tên tệp không hợp lệ.' });
  }
  const filePath = path.join(AUDIO_DIR, safeName);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Không tìm thấy tệp âm thanh.' });
  }

  const stat = fs.statSync(filePath);
  const ext = path.extname(safeName).toLowerCase();
  const mimeMap = {
    '.wav': 'audio/wav',
    '.mp3': 'audio/mpeg',
    '.ogg': 'audio/ogg',
    '.webm': 'audio/webm',
  };
  const contentType = mimeMap[ext] || 'audio/wav';
  const range = req.headers.range;

  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = Number.parseInt(parts[0], 10);
    const end = parts[1] ? Number.parseInt(parts[1], 10) : stat.size - 1;
    if (Number.isNaN(start) || start >= stat.size || end >= stat.size || start > end) {
      res.status(416).setHeader('Content-Range', `bytes */${stat.size}`);
      return res.end();
    }
    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Content-Length': chunkSize,
      'Content-Type': contentType,
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': stat.size,
      'Content-Type': contentType,
    });
    fs.createReadStream(filePath).pipe(res);
  }
});

// SPA fallback for /invite/:slug and client routes
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  const indexHtml = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(indexHtml)) {
    return res.sendFile(indexHtml);
  }
  return res.status(503).send('Ứng dụng đang được biên dịch. Vui lòng thử lại sau giây lát.');
});

app.listen(PORT, HOST, () => {
  console.log(`HỶ NHẬT Wedding Studio listening at http://localhost:${PORT}`);
});
