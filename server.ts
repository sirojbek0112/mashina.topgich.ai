import 'dotenv/config';
import crypto from 'crypto';
import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { analyzeCarImageWithGemini, estimateCarPriceWithGemini } from './src/server/ai.ts';
import {
  createSession,
  db,
  getAdminStats,
  getAuditLogs,
  getCarById,
  getChatDirectoryUsers,
  getConversationMessages,
  getPlatformSettings,
  getPriceComparisonForCar,
  getSavedSearches,
  getUserByToken,
  getUserConversations,
  hashPassword,
  initDatabase,
  mapUserRow,
  queryCars,
  recordAuditLog,
  seedDemoCatalog,
  toggleFavoriteContact,
  updatePlatformSettings,
  verifyPassword,
} from './src/server/db.ts';
import type { Language, User } from './src/shared/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

initDatabase();

const app = express();
app.use(express.json({ limit: '15mb' }));

// Safe upload storage with UUID filenames and strict image MIME filter
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const extMap: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
    };
    const ext = extMap[file.mimetype] || '.jpg';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WEBP images are allowed'));
    }
  },
});

// Path-confined upload serving
app.get('/uploads/:filename', (req, res) => {
  const safeName = path.basename(req.params.filename);
  const resolved = path.resolve(UPLOADS_DIR, safeName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }
  res.sendFile(resolved);
});

interface AuthedRequest extends Request {
  user?: User | null;
  token?: string;
}

function attachUser(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    req.token = token;
    req.user = getUserByToken(token);
  } else {
    req.user = null;
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Tizimga kirish talab qilinadi' });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'super_admin')) {
    res.status(403).json({ error: 'Administrator huquqi talab qilinadi' });
    return;
  }
  next();
}

function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'super_admin') {
    res.status(403).json({ error: 'Super Admin huquqi talab qilinadi' });
    return;
  }
  next();
}

app.use(attachUser);

// Health & capabilities
app.get('/api/health', (_req, res) => {
  const settings = getPlatformSettings();
  const hasGeminiKey = Boolean(
    process.env.GEMINI_API_KEY &&
      process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY' &&
      process.env.GEMINI_API_KEY.trim() !== ''
  );
  res.json({ ok: true, aiAvailable: hasGeminiKey && settings.aiEnabled, settings });
});

// Auth endpoints
app.post('/api/auth/register', (req, res) => {
  const settings = getPlatformSettings();
  if (!settings.allowNewRegistrations) {
    res.status(403).json({ error: 'Yangi foydalanuvchilar ro‘yxatdan o‘tishi vaqtincha to‘xtatilgan' });
    return;
  }
  const { name, email, password, phone, region } = req.body || {};
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    res.status(400).json({ error: 'Ism kamida 2 ta belgidan iborat bo‘lishi kerak' });
    return;
  }
  if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'To‘g‘ri email manzilini kiriting' });
    return;
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ error: 'Parol kamida 6 ta belgidan iborat bo‘lishi kerak' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'Bu email allaqachon ro‘yxatdan o‘tgan' });
    return;
  }

  const passwordHash = hashPassword(password);
  const result = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, phone, region)
       VALUES (?, ?, ?, 'user', ?, ?)`
    )
    .run(name.trim(), normalizedEmail, passwordHash, String(phone || '').trim(), String(region || 'toshkent_sh'));

  const userId = result.lastInsertRowid as number;
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  const token = createSession(userId);
  broadcastChatEvent('directory_updated', { userId });
  res.status(201).json({ token, user: mapUserRow(userRow) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    res.status(400).json({ error: 'Email va parolni kiriting' });
    return;
  }
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).trim().toLowerCase()) as any;
  if (!row || !verifyPassword(String(password), row.password_hash)) {
    res.status(401).json({ error: 'Email yoki parol noto‘g‘ri' });
    return;
  }
  if (row.is_suspended) {
    res.status(403).json({ error: 'Hisobingiz Super Admin tomonidan vaqtincha bloklangan' });
    return;
  }

  const token = createSession(row.id);
  res.json({ token, user: mapUserRow(row) });
});

app.post('/api/auth/logout', (req: AuthedRequest, res) => {
  if (req.token) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(req.token);
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', (req: AuthedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  res.json({ user: req.user });
});

app.put('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
  const { name, phone, region, avatarUrl } = req.body || {};
  const userId = req.user!.id;
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    res.status(400).json({ error: 'Ism kamida 2 ta belgidan iborat bo‘lishi kerak' });
    return;
  }
  const safeAvatar =
    typeof avatarUrl === 'string' && (avatarUrl === '' || avatarUrl.startsWith('/uploads/') || avatarUrl.startsWith('/src/assets/'))
      ? avatarUrl
      : req.user!.avatarUrl;

  db.prepare(`UPDATE users SET name = ?, phone = ?, region = ?, avatar_url = ? WHERE id = ?`).run(
    name.trim(),
    String(phone || '').trim(),
    String(region || 'toshkent_sh'),
    safeAvatar,
    userId
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  broadcastChatEvent('directory_updated', { userId });
  res.json({ user: mapUserRow(updated) });
});

// Super Admin & Admin bootstrap / passcode verification
app.get('/api/admin/bootstrap-status', (_req, res) => {
  const superAdminCount = (db.prepare(`SELECT COUNT(*) as cnt FROM users WHERE role = 'super_admin'`).get() as { cnt: number }).cnt;
  const adminCount = (db.prepare(`SELECT COUNT(*) as cnt FROM users WHERE role IN ('admin', 'super_admin')`).get() as { cnt: number }).cnt;
  const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim() !== '');
  res.json({
    superAdminClaimed: superAdminCount > 0,
    adminClaimed: adminCount > 0,
    hasEnvPasscode,
  });
});

app.post('/api/admin/claim', (req: AuthedRequest, res) => {
  const { name, email, password, passcode } = req.body || {};
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  const superAdminCount = (db.prepare(`SELECT COUNT(*) as cnt FROM users WHERE role = 'super_admin'`).get() as { cnt: number }).cnt;

  if (envPasscode) {
    if (!passcode || passcode !== envPasscode) {
      res.status(403).json({ error: 'ADMIN_PASSCODE noto‘g‘ri' });
      return;
    }
    if (req.user) {
      db.prepare(`UPDATE users SET role = 'super_admin' WHERE id = ?`).run(req.user.id);
      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
      recordAuditLog({
        actorId: req.user.id,
        actorName: req.user.name,
        action: 'CLAIM_SUPER_ADMIN',
        targetType: 'user',
        targetId: req.user.id,
        details: 'Claimed Super Admin via ADMIN_PASSCODE',
      });
      res.json({ user: mapUserRow(updated), token: req.token });
      return;
    }
  } else if (superAdminCount > 0) {
    res.status(403).json({ error: 'Super Admin hisobi allaqachon yaratilgan. Super Admin email va paroli bilan kiring.' });
    return;
  }

  if (!name || !email || !password || String(password).length < 6) {
    res.status(400).json({ error: 'Ism, email va kamida 6 belgili parol kiriting' });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail) as any;
  let adminUserId: number;
  const hash = hashPassword(String(password));

  if (existing) {
    db.prepare(`UPDATE users SET role = 'super_admin', password_hash = ?, name = ?, is_suspended = 0 WHERE id = ?`).run(
      hash,
      String(name).trim(),
      existing.id
    );
    adminUserId = existing.id;
  } else {
    const info = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, phone, region)
         VALUES (?, ?, ?, 'super_admin', '+998 90 000 00 01', 'toshkent_sh')`
      )
      .run(String(name).trim(), normalizedEmail, hash);
    adminUserId = info.lastInsertRowid as number;
  }

  const token = createSession(adminUserId);
  const adminUser = db.prepare('SELECT * FROM users WHERE id = ?').get(adminUserId);
  const mapped = mapUserRow(adminUser);
  recordAuditLog({
    actorId: mapped.id,
    actorName: mapped.name,
    action: 'BOOTSTRAP_SUPER_ADMIN',
    targetType: 'user',
    targetId: mapped.id,
    details: `Initial Super Admin created (${mapped.email})`,
  });
  res.status(201).json({ token, user: mapped });
});

// Image upload endpoint
app.post('/api/upload', requireAuth, upload.single('image'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Rasm fayli yuklanmadi' });
    return;
  }
  res.json({ url: `/uploads/${req.file.filename}` });
});

// Public image upload for AI scanner preview or multipart AI scan
app.post('/api/ai/recognize', upload.single('image'), async (req: AuthedRequest, res) => {
  try {
    const settings = getPlatformSettings();
    const lang = (['uz', 'ru', 'en'].includes(req.body?.lang) ? req.body.lang : 'uz') as Language;
    const forceDemo = !settings.aiEnabled || req.body?.forceDemo === true || req.body?.forceDemo === 'true';
    const hint = typeof req.body?.hint === 'string' ? req.body.hint : undefined;

    let base64Data = '';
    let mimeType = 'image/jpeg';

    if (req.file) {
      const resolved = path.resolve(UPLOADS_DIR, path.basename(req.file.filename));
      if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload path' });
        return;
      }
      base64Data = fs.readFileSync(resolved).toString('base64');
      mimeType = req.file.mimetype;
    } else if (typeof req.body?.imageBase64 === 'string' && req.body.imageBase64.length > 0) {
      const raw = req.body.imageBase64;
      const match = raw.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
      if (match) {
        mimeType = match[1];
        base64Data = match[2];
      } else {
        base64Data = raw;
      }
    } else if (typeof req.body?.sampleImageUrl === 'string' && req.body.sampleImageUrl.startsWith('/src/assets/images/')) {
      const assetsDir = path.resolve(__dirname, 'src', 'assets', 'images');
      const safeFile = path.basename(req.body.sampleImageUrl);
      const resolved = path.resolve(assetsDir, safeFile);
      if (resolved.startsWith(assetsDir + path.sep) && fs.existsSync(resolved)) {
        base64Data = fs.readFileSync(resolved).toString('base64');
        mimeType = 'image/jpeg';
      }
    }

    if (!base64Data && !forceDemo) {
      res.status(400).json({ error: 'Tahlil uchun avtomobil rasmini yuklang' });
      return;
    }

    const analysis = await analyzeCarImageWithGemini({
      base64Data,
      mimeType,
      lang,
      forceDemo,
      hint: hint || req.body?.sampleImageUrl,
    });

    // Log AI scan to database
    db.prepare(
      `INSERT INTO ai_scans (user_id, brand, model, estimated_year, body_type, confidence, mode)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      req.user?.id || null,
      analysis.brand,
      analysis.model,
      analysis.estimatedYear,
      analysis.bodyType,
      analysis.confidence,
      analysis.mode
    );

    // Find matched listings in marketplace
    let matchedListings = queryCars({ brand: analysis.brand, model: analysis.model }, req.user?.id);
    if (matchedListings.length === 0) {
      matchedListings = queryCars({ brand: analysis.brand }, req.user?.id);
    }
    if (matchedListings.length === 0) {
      matchedListings = queryCars({ bodyType: analysis.bodyType }, req.user?.id);
    }

    const priceComparison = getPriceComparisonForCar(
      analysis.brand,
      analysis.model,
      analysis.bodyType,
      undefined,
      req.user?.id
    );

    res.json({
      ...analysis,
      matchedListings,
      priceComparison,
    });
  } catch (err: any) {
    console.error('AI recognize error:', err);
    res.status(502).json({
      error: err?.message || 'AI tahlil xizmatida xatolik yuz berdi',
    });
  }
});

app.post('/api/ai/price-estimate', async (req: AuthedRequest, res) => {
  try {
    const { brand, model, year, mileageKm, fuelType, lang } = req.body || {};
    if (!brand || !model) {
      res.status(400).json({ error: 'Marka va modelni kiriting' });
      return;
    }
    const comparison = getPriceComparisonForCar(String(brand), String(model), 'Sedan', undefined, req.user?.id);
    const estimate = await estimateCarPriceWithGemini({
      brand: String(brand),
      model: String(model),
      year: Number(year) || 2023,
      mileageKm: Number(mileageKm) || 20000,
      fuelType: String(fuelType || 'Benzin'),
      comparableAvgUsd: comparison.avgPrice,
      lang: (['uz', 'ru', 'en'].includes(lang) ? lang : 'uz') as Language,
    });

    res.json({ ...estimate, comparison });
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Narx baholashda xatolik' });
  }
});

// Cars Marketplace CRUD
app.get('/api/cars', (req: AuthedRequest, res) => {
  const q = req.query;
  const cars = queryCars(
    {
      q: typeof q.q === 'string' ? q.q : undefined,
      brand: typeof q.brand === 'string' ? q.brand : undefined,
      model: typeof q.model === 'string' ? q.model : undefined,
      minPrice: q.minPrice ? Number(q.minPrice) : undefined,
      maxPrice: q.maxPrice ? Number(q.maxPrice) : undefined,
      minYear: q.minYear ? Number(q.minYear) : undefined,
      maxYear: q.maxYear ? Number(q.maxYear) : undefined,
      maxMileage: q.maxMileage ? Number(q.maxMileage) : undefined,
      bodyType: typeof q.bodyType === 'string' ? q.bodyType : undefined,
      fuelType: typeof q.fuelType === 'string' ? q.fuelType : undefined,
      transmission: typeof q.transmission === 'string' ? q.transmission : undefined,
      region: typeof q.region === 'string' ? q.region : undefined,
      sort: (['newest', 'price_asc', 'price_desc', 'mileage_asc'].includes(String(q.sort))
        ? q.sort
        : 'newest') as any,
      includeDemo: q.includeDemo === 'false' ? false : true,
    },
    req.user?.id
  );
  res.json({ cars });
});

app.get('/api/cars/my', requireAuth, (req: AuthedRequest, res) => {
  const cars = queryCars({}, req.user!.id, {
    includeUnapproved: true,
    sellerIdOnly: req.user!.id,
  });
  res.json({ cars });
});

app.get('/api/cars/region-counts', (_req, res) => {
  const rows = db
    .prepare(`SELECT region, COUNT(*) as count FROM cars WHERE status = 'approved' GROUP BY region`)
    .all() as Array<{ region: string; count: number }>;
  const counts: Record<string, number> = {};
  for (const r of rows) counts[r.region] = r.count;
  res.json({ counts });
});

app.get('/api/cars/:id', (req: AuthedRequest, res) => {
  const carId = Number(req.params.id);
  if (!Number.isInteger(carId) || carId <= 0) {
    res.status(400).json({ error: 'Noto‘g‘ri avtomobil ID' });
    return;
  }
  const car = getCarById(carId, req.user?.id);
  if (!car) {
    res.status(404).json({ error: 'E‘lon topilmadi' });
    return;
  }

  // Increment views
  db.prepare('UPDATE cars SET views_count = views_count + 1 WHERE id = ?').run(carId);
  car.viewsCount += 1;

  const priceComparison = getPriceComparisonForCar(car.brand, car.model, car.bodyType, car.id, req.user?.id);
  const similarCars = priceComparison.comparableCars.slice(0, 3);

  res.json({ car, priceComparison, similarCars });
});

app.post('/api/cars', requireAuth, (req: AuthedRequest, res) => {
  const b = req.body || {};
  const required = ['brand', 'model', 'year', 'priceUsd', 'mileageKm', 'bodyType', 'fuelType', 'transmission', 'region'];
  for (const field of required) {
    if (b[field] === undefined || b[field] === null || String(b[field]).trim() === '') {
      res.status(400).json({ error: `Majburiy maydon to‘ldirilmagan: ${field}` });
      return;
    }
  }

  const year = Number(b.year);
  const priceUsd = Number(b.priceUsd);
  const mileageKm = Number(b.mileageKm);
  if (year < 1970 || year > 2027 || priceUsd <= 0 || mileageKm < 0) {
    res.status(400).json({ error: 'Yil, narx yoki yurgan masofa qiymati noto‘g‘ri' });
    return;
  }

  const images = Array.isArray(b.images) && b.images.length > 0
    ? b.images.filter((u: unknown) => typeof u === 'string' && (u.startsWith('/uploads/') || u.startsWith('/src/assets/')))
    : ['/src/assets/images/car_chevrolet_malibu_1795857716827.jpg'];

  if (b.phone && typeof b.phone === 'string') {
    db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(b.phone.trim(), req.user!.id);
  }

  const settings = getPlatformSettings();
  const initialStatus = settings.requireListingApproval ? 'pending' : 'approved';

  const result = db
    .prepare(
      `INSERT INTO cars (
        seller_id, brand, model, year, price_usd, mileage_km,
        body_type, fuel_type, transmission, color, engine, horsepower,
        region, description, images_json, status, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    )
    .run(
      req.user!.id,
      String(b.brand).trim(),
      String(b.model).trim(),
      year,
      priceUsd,
      mileageKm,
      String(b.bodyType).trim(),
      String(b.fuelType).trim(),
      String(b.transmission).trim(),
      String(b.color || 'Oq').trim(),
      String(b.engine || '2.0L').trim(),
      Number(b.horsepower) || 200,
      String(b.region).trim(),
      String(b.description || '').trim(),
      JSON.stringify(images),
      initialStatus
    );

  const created = getCarById(result.lastInsertRowid as number, req.user!.id);
  res.status(201).json({ car: created });
});

app.put('/api/cars/:id', requireAuth, (req: AuthedRequest, res) => {
  const carId = Number(req.params.id);
  const existing = getCarById(carId);
  if (!existing) {
    res.status(404).json({ error: 'E‘lon topilmadi' });
    return;
  }
  if (existing.sellerId !== req.user!.id && req.user!.role !== 'admin' && req.user!.role !== 'super_admin') {
    res.status(403).json({ error: 'Bu e‘lonni tahrirlash huquqingiz yo‘q' });
    return;
  }

  const b = req.body || {};
  const images = Array.isArray(b.images) && b.images.length > 0
    ? b.images.filter((u: unknown) => typeof u === 'string' && (u.startsWith('/uploads/') || u.startsWith('/src/assets/')))
    : existing.images;

  db.prepare(
    `UPDATE cars SET
      brand = ?, model = ?, year = ?, price_usd = ?, mileage_km = ?,
      body_type = ?, fuel_type = ?, transmission = ?, color = ?, engine = ?,
      horsepower = ?, region = ?, description = ?, images_json = ?
     WHERE id = ?`
  ).run(
    String(b.brand || existing.brand).trim(),
    String(b.model || existing.model).trim(),
    Number(b.year) || existing.year,
    Number(b.priceUsd) || existing.priceUsd,
    b.mileageKm !== undefined ? Number(b.mileageKm) : existing.mileageKm,
    String(b.bodyType || existing.bodyType).trim(),
    String(b.fuelType || existing.fuelType).trim(),
    String(b.transmission || existing.transmission).trim(),
    String(b.color || existing.color).trim(),
    String(b.engine || existing.engine).trim(),
    Number(b.horsepower) || existing.horsepower,
    String(b.region || existing.region).trim(),
    String(b.description ?? existing.description).trim(),
    JSON.stringify(images),
    carId
  );

  res.json({ car: getCarById(carId, req.user!.id) });
});

app.delete('/api/cars/:id', requireAuth, (req: AuthedRequest, res) => {
  const carId = Number(req.params.id);
  const existing = getCarById(carId);
  if (!existing) {
    res.status(404).json({ error: 'E‘lon topilmadi' });
    return;
  }
  if (existing.sellerId !== req.user!.id && req.user!.role !== 'admin' && req.user!.role !== 'super_admin') {
    res.status(403).json({ error: 'Bu e‘lonni o‘chirish huquqingiz yo‘q' });
    return;
  }

  db.prepare('DELETE FROM cars WHERE id = ?').run(carId);
  if (req.user!.role === 'admin' || req.user!.role === 'super_admin') {
    recordAuditLog({
      actorId: req.user!.id,
      actorName: req.user!.name,
      action: 'DELETE_LISTING',
      targetType: 'car',
      targetId: carId,
      details: `${existing.brand} ${existing.model} (${existing.year})`,
    });
  }
  res.json({ ok: true });
});

// Favorites
app.get('/api/favorites', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT c.*, u.name as seller_name, u.phone as seller_phone, u.avatar_url as seller_avatar_url, u.region as seller_region
       FROM favorites f
       JOIN cars c ON c.id = f.car_id
       JOIN users u ON u.id = c.seller_id
       WHERE f.user_id = ?
       ORDER BY f.created_at DESC`
    )
    .all(req.user!.id);
  const cars = rows.map((r: any) => ({
    ...r,
    images: JSON.parse(r.images_json || '[]'),
    sellerId: r.seller_id,
    sellerName: r.seller_name,
    sellerPhone: r.seller_phone,
    sellerAvatarUrl: r.seller_avatar_url,
    sellerRegion: r.seller_region,
    priceUsd: r.price_usd,
    mileageKm: r.mileage_km,
    bodyType: r.body_type,
    fuelType: r.fuel_type,
    isDemo: Boolean(r.is_demo),
    viewsCount: r.views_count,
    isFavorite: true,
    createdAt: r.created_at,
  }));
  res.json({ cars });
});

app.post('/api/favorites/:carId', requireAuth, (req: AuthedRequest, res) => {
  const carId = Number(req.params.carId);
  const existing = db
    .prepare('SELECT 1 FROM favorites WHERE user_id = ? AND car_id = ?')
    .get(req.user!.id, carId);

  if (existing) {
    db.prepare('DELETE FROM favorites WHERE user_id = ? AND car_id = ?').run(req.user!.id, carId);
    res.json({ isFavorite: false });
  } else {
    db.prepare('INSERT OR IGNORE INTO favorites (user_id, car_id) VALUES (?, ?)').run(req.user!.id, carId);
    res.json({ isFavorite: true });
  }
});

// Saved searches
app.get('/api/saved-searches', requireAuth, (req: AuthedRequest, res) => {
  res.json({ searches: getSavedSearches(req.user!.id) });
});

app.post('/api/saved-searches', requireAuth, (req: AuthedRequest, res) => {
  const { label, filters } = req.body || {};
  if (!label || !filters) {
    res.status(400).json({ error: 'Qidiruv nomi va filtrlari kerak' });
    return;
  }
  const info = db
    .prepare('INSERT INTO saved_searches (user_id, label, filters_json) VALUES (?, ?, ?)')
    .run(req.user!.id, String(label).trim(), JSON.stringify(filters));
  res.status(201).json({ id: info.lastInsertRowid });
});

app.delete('/api/saved-searches/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM saved_searches WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  res.json({ ok: true });
});

// Real-Time Chat SSE Registry & Endpoints
const chatStreams = new Map<number, Set<Response>>();

function pushChatEvent(userId: number, eventName: string, data: unknown): void {
  const clients = chatStreams.get(userId);
  if (!clients || clients.size === 0) return;
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

function broadcastChatEvent(eventName: string, data: unknown): void {
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const clients of chatStreams.values()) {
    for (const res of clients) {
      try {
        res.write(payload);
      } catch {
        clients.delete(res);
      }
    }
  }
}

app.get('/api/chat/stream', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write(': connected\n\n');

  let set = chatStreams.get(userId);
  if (!set) {
    set = new Set();
    chatStreams.set(userId, set);
  }
  set.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    const userSet = chatStreams.get(userId);
    if (userSet) {
      userSet.delete(res);
      if (userSet.size === 0) chatStreams.delete(userId);
    }
  });
});

app.get('/api/chat/users', requireAuth, (req: AuthedRequest, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  const users = getChatDirectoryUsers(req.user!.id, q);
  res.json({ users });
});

app.post('/api/chat/favorites/:contactId', requireAuth, (req: AuthedRequest, res) => {
  const contactId = Number(req.params.contactId);
  if (!contactId || contactId === req.user!.id) {
    res.status(400).json({ error: 'Noto‘g‘ri foydalanuvchi tanlandi' });
    return;
  }
  const target = db
    .prepare(`SELECT id, email, is_suspended FROM users WHERE id = ?`)
    .get(contactId) as { id: number; email: string; is_suspended: number } | undefined;
  if (!target || target.is_suspended || target.email.endsWith('@demo.applo.uz')) {
    res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
    return;
  }
  const isFavorite = toggleFavoriteContact(req.user!.id, contactId);
  res.json({ isFavorite });
});

app.get('/api/chat/conversations', requireAuth, (req: AuthedRequest, res) => {
  const conversations = getUserConversations(req.user!.id);
  res.json({ conversations });
});

app.post('/api/chat/conversations', requireAuth, (req: AuthedRequest, res) => {
  const { carId, sellerId } = req.body || {};
  let targetSellerId = Number(sellerId);
  const targetCarId: number | null = carId ? Number(carId) : null;

  if (targetCarId) {
    const car = getCarById(targetCarId);
    if (!car) {
      res.status(404).json({ error: 'Avtomobil topilmadi' });
      return;
    }
    targetSellerId = car.sellerId;
  }

  if (!targetSellerId || targetSellerId === req.user!.id) {
    res.status(400).json({ error: 'O‘zingiz bilan chat ochib bo‘lmaydi' });
    return;
  }

  const targetUser = db
    .prepare('SELECT id, email, is_suspended FROM users WHERE id = ?')
    .get(targetSellerId) as { id: number; email: string; is_suspended: number } | undefined;

  if (!targetUser || targetUser.is_suspended) {
    res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
    return;
  }
  if (targetUser.email.endsWith('@demo.applo.uz')) {
    res.status(400).json({ error: 'Bu ko‘rgazmali demo e‘lon. Faqat haqiqiy foydalanuvchilar bilan chat ochish mumkin.' });
    return;
  }

  const existing = db
    .prepare(
      `SELECT id FROM conversations
       WHERE ((buyer_id = ? AND seller_id = ?) OR (buyer_id = ? AND seller_id = ?))
       AND (car_id = ? OR (? IS NULL AND car_id IS NULL))`
    )
    .get(req.user!.id, targetSellerId, targetSellerId, req.user!.id, targetCarId, targetCarId) as
    | { id: number }
    | undefined;

  if (existing) {
    res.json({ conversationId: existing.id });
    return;
  }

  const info = db
    .prepare('INSERT INTO conversations (car_id, buyer_id, seller_id) VALUES (?, ?, ?)')
    .run(targetCarId, req.user!.id, targetSellerId);
  const conversationId = info.lastInsertRowid as number;
  pushChatEvent(targetSellerId, 'directory_updated', { conversationId });
  res.status(201).json({ conversationId });
});

app.get('/api/chat/conversations/:id/messages', requireAuth, (req: AuthedRequest, res) => {
  const convId = Number(req.params.id);
  const conv = db
    .prepare('SELECT * FROM conversations WHERE id = ? AND (buyer_id = ? OR seller_id = ?)')
    .get(convId, req.user!.id, req.user!.id);
  if (!conv) {
    res.status(403).json({ error: 'Suhbatga ruxsat yo‘q' });
    return;
  }
  const messages = getConversationMessages(convId, req.user!.id);
  res.json({ messages });
});

app.post('/api/chat/conversations/:id/messages', requireAuth, (req: AuthedRequest, res) => {
  const convId = Number(req.params.id);
  const conv = db
    .prepare('SELECT * FROM conversations WHERE id = ? AND (buyer_id = ? OR seller_id = ?)')
    .get(convId, req.user!.id, req.user!.id) as { id: number; buyer_id: number; seller_id: number; car_id: number | null } | undefined;
  if (!conv) {
    res.status(403).json({ error: 'Suhbatga ruxsat yo‘q' });
    return;
  }
  const { content, sharedCarId } = req.body || {};
  if ((!content || String(content).trim() === '') && !sharedCarId) {
    res.status(400).json({ error: 'Bo‘sh xabar yuborib bo‘lmaydi' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO messages (conversation_id, sender_id, content, shared_car_id)
       VALUES (?, ?, ?, ?)`
    )
    .run(convId, req.user!.id, String(content || '').trim(), sharedCarId ? Number(sharedCarId) : null);

  db.prepare(`UPDATE conversations SET updated_at = datetime('now') WHERE id = ?`).run(convId);

  const messages = getConversationMessages(convId, req.user!.id);
  const created = messages.find((m) => m.id === info.lastInsertRowid);
  const recipientId = conv.buyer_id === req.user!.id ? conv.seller_id : conv.buyer_id;

  if (created) {
    pushChatEvent(recipientId, 'message', { conversationId: convId, message: created });
    pushChatEvent(req.user!.id, 'message', { conversationId: convId, message: created });
  }

  res.status(201).json({ message: created });
});

// Admin & Super Admin Endpoints
app.get('/api/admin/overview', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const stats = getAdminStats();
  const users = db
    .prepare(
      `SELECT u.*,
        (SELECT COUNT(*) FROM cars c WHERE c.seller_id = u.id) as listings_count
       FROM users u
       ORDER BY u.created_at DESC`
    )
    .all()
    .map((r: any) => ({ ...mapUserRow(r), listingsCount: r.listings_count }));

  const listings = queryCars({}, undefined, { includeUnapproved: true });
  const aiScans = db
    .prepare(
      `SELECT a.*, u.name as user_name
       FROM ai_scans a
       LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.id DESC
       LIMIT 30`
    )
    .all();

  const isSuper = req.user!.role === 'super_admin';
  const settings = getPlatformSettings();
  const auditLogs = isSuper ? getAuditLogs(60) : [];

  res.json({ stats, users, listings, aiScans, settings, auditLogs });
});

app.patch('/api/admin/cars/:id/status', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const carId = Number(req.params.id);
  const { status } = req.body || {};
  if (!['approved', 'pending', 'flagged'].includes(status)) {
    res.status(400).json({ error: 'Noto‘g‘ri status' });
    return;
  }
  db.prepare('UPDATE cars SET status = ? WHERE id = ?').run(status, carId);
  recordAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    action: `LISTING_${String(status).toUpperCase()}`,
    targetType: 'car',
    targetId: carId,
    details: `Status changed to ${status}`,
  });
  res.json({ ok: true });
});

// Super Admin Exclusive Role Assignment
app.patch('/api/admin/users/:id/role', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
  const targetId = Number(req.params.id);
  const { role } = req.body || {};
  if (!['user', 'admin', 'super_admin'].includes(role)) {
    res.status(400).json({ error: 'Noto‘g‘ri rol' });
    return;
  }
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as any;
  if (!target) {
    res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
    return;
  }
  if (target.role === 'super_admin' && role !== 'super_admin') {
    const superCount = (db.prepare(`SELECT COUNT(*) as cnt FROM users WHERE role = 'super_admin'`).get() as { cnt: number }).cnt;
    if (superCount <= 1) {
      res.status(400).json({ error: 'Tizimda kamida bitta Super Admin qolishi shart' });
      return;
    }
  }
  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, targetId);
  recordAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    action: 'CHANGE_USER_ROLE',
    targetType: 'user',
    targetId,
    details: `${target.email}: ${target.role} -> ${role}`,
  });
  res.json({ ok: true });
});

// Super Admin Exclusive User Suspension
app.patch('/api/admin/users/:id/suspend', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
  const targetId = Number(req.params.id);
  const { isSuspended } = req.body || {};
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as any;
  if (!target) {
    res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
    return;
  }
  if (targetId === req.user!.id) {
    res.status(400).json({ error: 'O‘z hisobingizni bloklay olmaysiz' });
    return;
  }
  if (target.role === 'super_admin') {
    res.status(400).json({ error: 'Boshqa Super Adminni bloklash mumkin emas' });
    return;
  }

  const nextVal = isSuspended ? 1 : 0;
  db.prepare('UPDATE users SET is_suspended = ? WHERE id = ?').run(nextVal, targetId);
  if (nextVal === 1) {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetId);
  }
  recordAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    action: nextVal ? 'SUSPEND_USER' : 'UNSUSPEND_USER',
    targetType: 'user',
    targetId,
    details: target.email,
  });
  res.json({ ok: true });
});

// Super Admin Exclusive User Delete
app.delete('/api/admin/users/:id', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
  const targetId = Number(req.params.id);
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as any;
  if (!target) {
    res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
    return;
  }
  if (targetId === req.user!.id || target.role === 'super_admin') {
    res.status(400).json({ error: 'Super Admin hisobini o‘chirib bo‘lmaydi' });
    return;
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
  recordAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    action: 'DELETE_USER',
    targetType: 'user',
    targetId,
    details: target.email,
  });
  res.json({ ok: true });
});

// Super Admin Global Settings & Bulk Operations
app.patch('/api/super-admin/settings', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
  const settings = updatePlatformSettings(req.body || {});
  recordAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    action: 'UPDATE_PLATFORM_SETTINGS',
    targetType: 'settings',
    targetId: 'global',
    details: JSON.stringify(settings),
  });
  res.json({ settings });
});

app.post('/api/super-admin/approve-all-pending', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
  const info = db.prepare(`UPDATE cars SET status = 'approved' WHERE status = 'pending'`).run();
  recordAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    action: 'APPROVE_ALL_PENDING',
    targetType: 'car',
    targetId: 'bulk',
    details: `${info.changes} listings approved`,
  });
  res.json({ approvedCount: info.changes });
});

app.post('/api/super-admin/demo-reset', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
  db.prepare('DELETE FROM cars WHERE is_demo = 1').run();
  seedDemoCatalog();
  recordAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    action: 'RESET_DEMO_CATALOG',
    targetType: 'car',
    targetId: 'demo',
    details: 'Demo catalog reset to defaults',
  });
  res.json({ ok: true });
});

app.delete('/api/super-admin/demo-clear', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
  const info = db.prepare('DELETE FROM cars WHERE is_demo = 1').run();
  recordAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    action: 'CLEAR_DEMO_CATALOG',
    targetType: 'car',
    targetId: 'demo',
    details: `${info.changes} demo listings removed`,
  });
  res.json({ ok: true });
});

// Error handler
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Server error:', err);
  res.status(err?.status || 500).json({ error: err?.message || 'Ichki server xatoligi' });
});

const PORT = 3000;

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`APPLO AI server listening on http://localhost:${PORT}`);
  });
}

startServer();
