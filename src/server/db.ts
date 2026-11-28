import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { GENERATED_CAR_IMAGES } from '../shared/constants.ts';
import type {
  AdminStats,
  AuditLogEntry,
  CarFilters,
  CarListing,
  ChatMessage,
  Conversation,
  PlatformSettings,
  PriceComparisonStats,
  SavedSearch,
  User,
  UserRole,
} from '../shared/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'applo.db');
export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      is_suspended INTEGER NOT NULL DEFAULT 0,
      phone TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT 'toshkent_sh',
      avatar_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cars (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER NOT NULL,
      brand TEXT NOT NULL,
      model TEXT NOT NULL,
      year INTEGER NOT NULL,
      price_usd INTEGER NOT NULL,
      mileage_km INTEGER NOT NULL,
      body_type TEXT NOT NULL,
      fuel_type TEXT NOT NULL,
      transmission TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT 'Kumushrang',
      engine TEXT NOT NULL DEFAULT '2.0L',
      horsepower INTEGER NOT NULL DEFAULT 200,
      region TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      images_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'approved',
      is_demo INTEGER NOT NULL DEFAULT 0,
      views_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS favorites (
      user_id INTEGER NOT NULL,
      car_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, car_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS saved_searches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      label TEXT NOT NULL,
      filters_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      car_id INTEGER,
      buyer_id INTEGER NOT NULL,
      seller_id INTEGER NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE SET NULL,
      FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL,
      sender_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      shared_car_id INTEGER,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (shared_car_id) REFERENCES cars(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS ai_scans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      brand TEXT NOT NULL,
      model TEXT NOT NULL,
      estimated_year INTEGER NOT NULL,
      body_type TEXT NOT NULL,
      confidence REAL NOT NULL,
      mode TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER,
      actor_name TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL DEFAULT '',
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS favorite_contacts (
      user_id INTEGER NOT NULL,
      contact_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, contact_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (contact_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Safe migration for existing DBs missing is_suspended column
  const userCols = db.prepare(`PRAGMA table_info(users)`).all() as Array<{ name: string }>;
  if (!userCols.some((c) => c.name === 'is_suspended')) {
    db.exec(`ALTER TABLE users ADD COLUMN is_suspended INTEGER NOT NULL DEFAULT 0`);
  }

  // Seed default platform settings if missing
  const insertSetting = db.prepare(`INSERT OR IGNORE INTO platform_settings (key, value) VALUES (?, ?)`);
  insertSetting.run('require_listing_approval', 'false');
  insertSetting.run('allow_new_registrations', 'true');
  insertSetting.run('ai_enabled', 'true');

  seedDemoCatalog();

  // Remove any previously seeded demo chat conversations and demo community-only profiles
  db.exec(`
    DELETE FROM conversations
    WHERE buyer_id IN (SELECT id FROM users WHERE email LIKE '%@demo.applo.uz')
       OR seller_id IN (SELECT id FROM users WHERE email LIKE '%@demo.applo.uz');
    DELETE FROM users
    WHERE email IN ('azizbek.karimov@demo.applo.uz', 'madina.rustamova@demo.applo.uz');
  `);
}

export function seedDemoCatalog(): void {
  const existingCars = db.prepare('SELECT COUNT(*) as cnt FROM cars WHERE is_demo = 1').get() as { cnt: number };
  if (existingCars.cnt > 0) return;

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, phone, region, avatar_url)
    VALUES (?, ?, ?, 'user', ?, ?, ?)
  `);

  const seller1Hash = hashPassword(crypto.randomBytes(24).toString('hex'));
  const seller2Hash = hashPassword(crypto.randomBytes(24).toString('hex'));
  const seller3Hash = hashPassword(crypto.randomBytes(24).toString('hex'));

  const s1 = insertUser.run(
    'Toshkent Avto Salon (Demo)',
    'salon.toshkent@demo.applo.uz',
    seller1Hash,
    '+998 90 123 45 67',
    'toshkent_sh',
    ''
  ).lastInsertRowid as number;

  const s2 = insertUser.run(
    'Samarqand Premium Motors (Demo)',
    'motors.samarqand@demo.applo.uz',
    seller2Hash,
    '+998 91 555 20 10',
    'samarqand',
    ''
  ).lastInsertRowid as number;

  const s3 = insertUser.run(
    'Vodiy Auto Hub (Demo)',
    'hub.fargona@demo.applo.uz',
    seller3Hash,
    '+998 93 777 88 99',
    'fargona',
    ''
  ).lastInsertRowid as number;

  const insertCar = db.prepare(`
    INSERT INTO cars (
      seller_id, brand, model, year, price_usd, mileage_km,
      body_type, fuel_type, transmission, color, engine, horsepower,
      region, description, images_json, status, is_demo, views_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  const demoCars = [
    {
      sellerId: s1,
      brand: 'BYD',
      model: 'Han EV',
      year: 2024,
      priceUsd: 38900,
      mileageKm: 4200,
      bodyType: 'Sedan',
      fuelType: 'Elektr',
      transmission: 'Reduktor (EV)',
      color: 'Obsidian Qora',
      engine: '85.4 kWh Dual Motor',
      horsepower: 517,
      region: 'toshkent_sh',
      description: 'Ideal holatda, rasmiy kafolat, 610 km yurish zaxirasi, Dynaudio akustika va Nappa charm salon.',
      images: [GENERATED_CAR_IMAGES.bydHan, GENERATED_CAR_IMAGES.heroElectric],
      status: 'approved',
      views: 412,
    },
    {
      sellerId: s2,
      brand: 'BYD',
      model: 'Han EV',
      year: 2023,
      priceUsd: 34500,
      mileageKm: 18500,
      bodyType: 'Sedan',
      fuelType: 'Elektr',
      transmission: 'Reduktor (EV)',
      color: 'Kumushrang',
      engine: '85.4 kWh Flagship',
      horsepower: 517,
      region: 'samarqand',
      description: 'Birinchi qo‘l, bo‘yalmagan, zaryadka qurilmasi bilan birga beriladi.',
      images: [GENERATED_CAR_IMAGES.heroElectric, GENERATED_CAR_IMAGES.bydHan],
      status: 'approved',
      views: 289,
    },
    {
      sellerId: s1,
      brand: 'BMW',
      model: 'M5 Competition',
      year: 2022,
      priceUsd: 98500,
      mileageKm: 19400,
      bodyType: 'Sedan',
      fuelType: 'Benzin',
      transmission: 'Avtomat',
      color: 'Sapphire Ko‘k',
      engine: '4.4L V8 TwinTurbo',
      horsepower: 625,
      region: 'toshkent_sh',
      description: 'To‘liq M Competition komplektatsiya, karbon tom, keramika tormoz, Harman Kardon audio tizimi.',
      images: [GENERATED_CAR_IMAGES.bmwM5],
      status: 'approved',
      views: 684,
    },
    {
      sellerId: s1,
      brand: 'BMW',
      model: 'M5 Competition',
      year: 2021,
      priceUsd: 89000,
      mileageKm: 34200,
      bodyType: 'Sedan',
      fuelType: 'Benzin',
      transmission: 'Avtomat',
      color: 'To‘q Ko‘k',
      engine: '4.4L V8 TwinTurbo',
      horsepower: 625,
      region: 'toshkent_vil',
      description: 'Rasmiy dilerda xizmat ko‘rsatilgan, barcha moy va filtrlar yangilangan.',
      images: [GENERATED_CAR_IMAGES.bmwM5],
      status: 'approved',
      views: 318,
    },
    {
      sellerId: s1,
      brand: 'Mercedes-Benz',
      model: 'GLE 450',
      year: 2023,
      priceUsd: 92000,
      mileageKm: 11200,
      bodyType: 'SUV',
      fuelType: 'Gibrid',
      transmission: 'Avtomat',
      color: 'Marvarid Oq',
      engine: '3.0L Inline-6 EQ Boost',
      horsepower: 381,
      region: 'toshkent_sh',
      description: 'AMG Line tashqi va ichki paket, pnevmo osma, Burmester 3D audio, panoramali tom.',
      images: [GENERATED_CAR_IMAGES.mercedesGle],
      status: 'approved',
      views: 530,
    },
    {
      sellerId: s2,
      brand: 'Mercedes-Benz',
      model: 'GLE 450',
      year: 2022,
      priceUsd: 84500,
      mileageKm: 28900,
      bodyType: 'SUV',
      fuelType: 'Benzin',
      transmission: 'Avtomat',
      color: 'Oq',
      engine: '3.0L Turbo 4MATIC',
      horsepower: 367,
      region: 'buxoro',
      description: 'Buxoro shahrida ko‘rish mumkin, to‘liq tarix mavjud, himoya plyonkada.',
      images: [GENERATED_CAR_IMAGES.mercedesGle],
      status: 'approved',
      views: 245,
    },
    {
      sellerId: s3,
      brand: 'Chevrolet',
      model: 'Malibu 2 Turbo',
      year: 2023,
      priceUsd: 26800,
      mileageKm: 21500,
      bodyType: 'Sedan',
      fuelType: 'Benzin',
      transmission: 'Avtomat',
      color: 'Kumushrang',
      engine: '2.0L Turbo',
      horsepower: 253,
      region: 'fargona',
      description: 'Premier komplektatsiya, panorama lyuk, Bose audio, toza tarix.',
      images: [GENERATED_CAR_IMAGES.chevroletMalibu],
      status: 'approved',
      views: 492,
    },
    {
      sellerId: s3,
      brand: 'Chevrolet',
      model: 'Malibu 2 Turbo',
      year: 2022,
      priceUsd: 23900,
      mileageKm: 41000,
      bodyType: 'Sedan',
      fuelType: 'Benzin',
      transmission: 'Avtomat',
      color: 'Kulrang',
      engine: '2.0L Turbo',
      horsepower: 253,
      region: 'andijon',
      description: 'O‘z vaqtida texnik ko‘rikdan o‘tgan, hech qanday xarajat talab qilmaydi.',
      images: [GENERATED_CAR_IMAGES.chevroletMalibu],
      status: 'approved',
      views: 377,
    },
    {
      sellerId: s1,
      brand: 'Porsche',
      model: 'Taycan',
      year: 2024,
      priceUsd: 118000,
      mileageKm: 3100,
      bodyType: 'Sedan',
      fuelType: 'Elektr',
      transmission: 'Reduktor (EV)',
      color: 'Muz Kulrang',
      engine: '93.4 kWh Performance Battery Plus',
      horsepower: 571,
      region: 'toshkent_sh',
      description: 'Taycan 4S / Turbo S optika, Sport Chrono paket, adaptiv pnevmo osma.',
      images: [GENERATED_CAR_IMAGES.porscheTaycan, GENERATED_CAR_IMAGES.heroElectric],
      status: 'approved',
      views: 741,
    },
    {
      sellerId: s2,
      brand: 'Porsche',
      model: 'Taycan',
      year: 2022,
      priceUsd: 96000,
      mileageKm: 16800,
      bodyType: 'Sedan',
      fuelType: 'Elektr',
      transmission: 'Reduktor (EV)',
      color: 'Kumush',
      engine: '79.2 kWh RWD',
      horsepower: 476,
      region: 'navoiy',
      description: 'Yevropa spetsifikatsiyasi, CCS2 tez quvvatlash porti, a’lo holatda.',
      images: [GENERATED_CAR_IMAGES.porscheTaycan],
      status: 'approved',
      views: 198,
    },
    {
      sellerId: s3,
      brand: 'Chevrolet',
      model: 'Malibu 2 Turbo',
      year: 2024,
      priceUsd: 29500,
      mileageKm: 6400,
      bodyType: 'Sedan',
      fuelType: 'Benzin',
      transmission: 'Avtomat',
      color: 'Kumushrang',
      engine: '2.0L Turbo XL',
      horsepower: 253,
      region: 'namangan',
      description: 'Yangi holatda, bron plyonka qilingan, kafolatda.',
      images: [GENERATED_CAR_IMAGES.chevroletMalibu],
      status: 'pending',
      views: 64,
    },
    {
      sellerId: s2,
      brand: 'BYD',
      model: 'Han EV',
      year: 2024,
      priceUsd: 36900,
      mileageKm: 9200,
      bodyType: 'Sedan',
      fuelType: 'Elektr',
      transmission: 'Reduktor (EV)',
      color: 'Marvarid Kumush',
      engine: '85.4 kWh',
      horsepower: 517,
      region: 'xorazm',
      description: 'Urganch shahrida, rusifikatsiya qilingan multimedia va CarPlay mavjud.',
      images: [GENERATED_CAR_IMAGES.heroElectric, GENERATED_CAR_IMAGES.bydHan],
      status: 'approved',
      views: 156,
    },
  ];

  for (const car of demoCars) {
    insertCar.run(
      car.sellerId,
      car.brand,
      car.model,
      car.year,
      car.priceUsd,
      car.mileageKm,
      car.bodyType,
      car.fuelType,
      car.transmission,
      car.color,
      car.engine,
      car.horsepower,
      car.region,
      car.description,
      JSON.stringify(car.images),
      car.status,
      car.views
    );
  }
}

export function mapUserRow(row: any): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role as UserRole,
    isSuspended: Boolean(row.is_suspended),
    phone: row.phone,
    region: row.region,
    avatarUrl: row.avatar_url,
    createdAt: row.created_at,
  };
}

export function mapCarRow(row: any, favoriteCarIds?: Set<number>): CarListing {
  let images: string[] = [];
  try {
    images = JSON.parse(row.images_json || '[]');
  } catch {
    images = [];
  }
  return {
    id: row.id,
    sellerId: row.seller_id,
    sellerName: row.seller_name || 'Sotuvchi',
    sellerPhone: row.seller_phone || '',
    sellerAvatarUrl: row.seller_avatar_url || '',
    sellerRegion: row.seller_region || row.region,
    brand: row.brand,
    model: row.model,
    year: row.year,
    priceUsd: row.price_usd,
    mileageKm: row.mileage_km,
    bodyType: row.body_type,
    fuelType: row.fuel_type,
    transmission: row.transmission,
    color: row.color,
    engine: row.engine,
    horsepower: row.horsepower,
    region: row.region,
    description: row.description,
    images,
    status: row.status,
    isDemo: Boolean(row.is_demo),
    viewsCount: row.views_count,
    isFavorite: favoriteCarIds ? favoriteCarIds.has(row.id) : false,
    createdAt: row.created_at,
  };
}

export function getUserByToken(token: string | undefined): User | null {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > datetime('now') AND u.is_suspended = 0`
    )
    .get(token);
  return row ? mapUserRow(row) : null;
}

export function createSession(userId: number): string {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare(
    `INSERT INTO sessions (token, user_id, expires_at)
     VALUES (?, ?, datetime('now', '+7 days'))`
  ).run(token, userId);
  return token;
}

export function getFavoriteIdsForUser(userId: number | undefined): Set<number> {
  if (!userId) return new Set();
  const rows = db
    .prepare('SELECT car_id FROM favorites WHERE user_id = ?')
    .all(userId) as Array<{ car_id: number }>;
  return new Set(rows.map((r) => r.car_id));
}

export function queryCars(
  filters: CarFilters,
  viewerUserId?: number,
  options?: { includeUnapproved?: boolean; sellerIdOnly?: number }
): CarListing[] {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (!options?.includeUnapproved) {
    conditions.push(`c.status = 'approved'`);
  }
  if (options?.sellerIdOnly) {
    conditions.push(`c.seller_id = ?`);
    params.push(options.sellerIdOnly);
  }
  if (filters.includeDemo === false) {
    conditions.push(`c.is_demo = 0`);
  }
  if (filters.q && filters.q.trim()) {
    const term = `%${filters.q.trim()}%`;
    conditions.push(`(c.brand LIKE ? OR c.model LIKE ? OR c.description LIKE ? OR c.region LIKE ?)`);
    params.push(term, term, term, term);
  }
  if (filters.brand) {
    conditions.push(`LOWER(c.brand) = LOWER(?)`);
    params.push(filters.brand);
  }
  if (filters.model) {
    conditions.push(`LOWER(c.model) LIKE LOWER(?)`);
    params.push(`%${filters.model}%`);
  }
  if (filters.minPrice !== undefined && !Number.isNaN(filters.minPrice)) {
    conditions.push(`c.price_usd >= ?`);
    params.push(filters.minPrice);
  }
  if (filters.maxPrice !== undefined && !Number.isNaN(filters.maxPrice)) {
    conditions.push(`c.price_usd <= ?`);
    params.push(filters.maxPrice);
  }
  if (filters.minYear !== undefined && !Number.isNaN(filters.minYear)) {
    conditions.push(`c.year >= ?`);
    params.push(filters.minYear);
  }
  if (filters.maxYear !== undefined && !Number.isNaN(filters.maxYear)) {
    conditions.push(`c.year <= ?`);
    params.push(filters.maxYear);
  }
  if (filters.maxMileage !== undefined && !Number.isNaN(filters.maxMileage)) {
    conditions.push(`c.mileage_km <= ?`);
    params.push(filters.maxMileage);
  }
  if (filters.bodyType) {
    conditions.push(`LOWER(c.body_type) = LOWER(?)`);
    params.push(filters.bodyType);
  }
  if (filters.fuelType) {
    conditions.push(`LOWER(c.fuel_type) = LOWER(?)`);
    params.push(filters.fuelType);
  }
  if (filters.transmission) {
    conditions.push(`LOWER(c.transmission) = LOWER(?)`);
    params.push(filters.transmission);
  }
  if (filters.region) {
    conditions.push(`c.region = ?`);
    params.push(filters.region);
  }

  let orderBy = 'c.is_demo ASC, c.created_at DESC, c.id DESC';
  if (filters.sort === 'price_asc') orderBy = 'c.price_usd ASC';
  if (filters.sort === 'price_desc') orderBy = 'c.price_usd DESC';
  if (filters.sort === 'mileage_asc') orderBy = 'c.mileage_km ASC';

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT c.*, u.name as seller_name, u.phone as seller_phone, u.avatar_url as seller_avatar_url, u.region as seller_region
    FROM cars c
    JOIN users u ON u.id = c.seller_id
    ${whereSql}
    ORDER BY ${orderBy}
  `;

  const rows = db.prepare(sql).all(...params);
  const favs = getFavoriteIdsForUser(viewerUserId);
  return rows.map((row) => mapCarRow(row, favs));
}

export function getCarById(carId: number, viewerUserId?: number): CarListing | null {
  const row = db
    .prepare(
      `SELECT c.*, u.name as seller_name, u.phone as seller_phone, u.avatar_url as seller_avatar_url, u.region as seller_region
       FROM cars c
       JOIN users u ON u.id = c.seller_id
       WHERE c.id = ?`
    )
    .get(carId);
  if (!row) return null;
  const favs = getFavoriteIdsForUser(viewerUserId);
  return mapCarRow(row, favs);
}

export function getPriceComparisonForCar(
  brand: string,
  model: string,
  bodyType: string,
  excludeCarId?: number,
  viewerUserId?: number
): PriceComparisonStats {
  const exactMatches = queryCars({ brand, model }, viewerUserId).filter((c) => c.id !== excludeCarId);
  let pool = exactMatches;

  if (pool.length < 2) {
    const brandMatches = queryCars({ brand }, viewerUserId).filter((c) => c.id !== excludeCarId);
    pool = brandMatches.length > 0 ? brandMatches : queryCars({ bodyType }, viewerUserId).filter((c) => c.id !== excludeCarId);
  }
  if (pool.length === 0) {
    pool = queryCars({}, viewerUserId).slice(0, 4);
  }

  const prices = pool.map((c) => c.priceUsd);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const avgPrice = Math.round(prices.reduce((acc, p) => acc + p, 0) / prices.length);

  return {
    minPrice,
    avgPrice,
    maxPrice,
    sampleSize: pool.length,
    aiEstimatedPrice: avgPrice,
    aiPriceNote: `${brand} ${model} va o'xshash ${bodyType} segmentidagi ${pool.length} ta e'lon asosida hisoblandi.`,
    comparableCars: pool.slice(0, 6),
  };
}

export function getSavedSearches(userId: number): SavedSearch[] {
  const rows = db
    .prepare('SELECT * FROM saved_searches WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId) as Array<any>;
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    label: r.label,
    filters: JSON.parse(r.filters_json || '{}'),
    createdAt: r.created_at,
  }));
}

export function getUserConversations(userId: number): Conversation[] {
  const rows = db
    .prepare(
      `SELECT conv.*,
        c.brand as car_brand, c.model as car_model, c.year as car_year, c.price_usd as car_price, c.images_json as car_images,
        buyer.id as b_id, buyer.name as b_name, buyer.phone as b_phone, buyer.region as b_region, buyer.avatar_url as b_avatar,
        seller.id as s_id, seller.name as s_name, seller.phone as s_phone, seller.region as s_region, seller.avatar_url as s_avatar,
        (SELECT content FROM messages m WHERE m.conversation_id = conv.id ORDER BY m.id DESC LIMIT 1) as last_message,
        (SELECT created_at FROM messages m WHERE m.conversation_id = conv.id ORDER BY m.id DESC LIMIT 1) as last_message_at,
        (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = conv.id AND m.sender_id != ? AND m.is_read = 0) as unread_count,
        EXISTS(
          SELECT 1 FROM favorite_contacts fc
          WHERE fc.user_id = ?
            AND fc.contact_id = (CASE WHEN conv.buyer_id = ? THEN conv.seller_id ELSE conv.buyer_id END)
        ) as other_is_favorite
       FROM conversations conv
       LEFT JOIN cars c ON c.id = conv.car_id
       JOIN users buyer ON buyer.id = conv.buyer_id
       JOIN users seller ON seller.id = conv.seller_id
       WHERE (conv.buyer_id = ? OR conv.seller_id = ?)
         AND buyer.email NOT LIKE '%@demo.applo.uz'
         AND seller.email NOT LIKE '%@demo.applo.uz'
         AND buyer.is_suspended = 0
         AND seller.is_suspended = 0
       ORDER BY other_is_favorite DESC, conv.updated_at DESC`
    )
    .all(userId, userId, userId, userId, userId) as Array<any>;

  return rows.map((r) => {
    const isBuyer = r.buyer_id === userId;
    let carImages: string[] = [];
    try {
      carImages = JSON.parse(r.car_images || '[]');
    } catch {
      carImages = [];
    }
    return {
      id: r.id,
      carId: r.car_id,
      carTitle: r.car_brand ? `${r.car_brand} ${r.car_model} (${r.car_year})` : null,
      carImage: carImages[0] || null,
      carPriceUsd: r.car_price || null,
      otherUser: isBuyer
        ? {
            id: r.s_id,
            name: r.s_name,
            phone: r.s_phone,
            region: r.s_region,
            avatarUrl: r.s_avatar,
            isFavorite: Boolean(r.other_is_favorite),
          }
        : {
            id: r.b_id,
            name: r.b_name,
            phone: r.b_phone,
            region: r.b_region,
            avatarUrl: r.b_avatar,
            isFavorite: Boolean(r.other_is_favorite),
          },
      lastMessage: r.last_message,
      lastMessageAt: r.last_message_at,
      unreadCount: r.unread_count,
      updatedAt: r.updated_at,
    };
  });
}

export function getChatDirectoryUsers(currentUserId: number, search?: string) {
  const conditions = [
    'u.id != ?',
    'u.is_suspended = 0',
    `u.email NOT LIKE '%@demo.applo.uz'`,
  ];
  const params: Array<string | number> = [currentUserId, currentUserId];

  if (search && search.trim()) {
    const term = `%${search.trim().toLowerCase()}%`;
    conditions.push(`(LOWER(u.name) LIKE ? OR LOWER(u.email) LIKE ? OR LOWER(u.phone) LIKE ? OR LOWER(u.region) LIKE ?)`);
    params.push(term, term, term, term);
  }

  const rows = db
    .prepare(
      `SELECT u.id, u.name, u.phone, u.region, u.avatar_url as avatarUrl, u.role, u.email, u.created_at as createdAt,
        (SELECT COUNT(*) FROM cars c WHERE c.seller_id = u.id AND c.status = 'approved') as listingsCount,
        EXISTS(SELECT 1 FROM favorite_contacts fc WHERE fc.user_id = ? AND fc.contact_id = u.id) as isFavorite
       FROM users u
       WHERE ${conditions.join(' AND ')}
       ORDER BY isFavorite DESC, u.id DESC`
    )
    .all(...params) as Array<any>;

  return rows.map((r) => ({
    id: r.id as number,
    name: r.name as string,
    phone: r.phone as string,
    region: r.region as string,
    avatarUrl: r.avatarUrl as string,
    role: r.role as UserRole,
    email: r.email as string,
    listingsCount: r.listingsCount as number,
    isFavorite: Boolean(r.isFavorite),
    createdAt: r.createdAt as string,
  }));
}

export function toggleFavoriteContact(userId: number, contactId: number): boolean {
  const existing = db
    .prepare('SELECT 1 FROM favorite_contacts WHERE user_id = ? AND contact_id = ?')
    .get(userId, contactId);
  if (existing) {
    db.prepare('DELETE FROM favorite_contacts WHERE user_id = ? AND contact_id = ?').run(userId, contactId);
    return false;
  }
  db.prepare('INSERT OR IGNORE INTO favorite_contacts (user_id, contact_id) VALUES (?, ?)').run(userId, contactId);
  return true;
}

export function getConversationMessages(conversationId: number, viewerUserId: number): ChatMessage[] {
  db.prepare(
    `UPDATE messages SET is_read = 1 WHERE conversation_id = ? AND sender_id != ?`
  ).run(conversationId, viewerUserId);

  const rows = db
    .prepare(
      `SELECT m.*, u.name as sender_name,
        sc.id as sc_id, sc.brand as sc_brand, sc.model as sc_model, sc.year as sc_year, sc.price_usd as sc_price, sc.images_json as sc_images, sc.region as sc_region
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       LEFT JOIN cars sc ON sc.id = m.shared_car_id
       WHERE m.conversation_id = ?
       ORDER BY m.id ASC`
    )
    .all(conversationId) as Array<any>;

  return rows.map((r) => {
    let scImage = '';
    if (r.sc_images) {
      try {
        const imgs = JSON.parse(r.sc_images);
        scImage = imgs[0] || '';
      } catch {
        scImage = '';
      }
    }
    return {
      id: r.id,
      conversationId: r.conversation_id,
      senderId: r.sender_id,
      senderName: r.sender_name,
      content: r.content,
      sharedCarId: r.shared_car_id,
      sharedCar: r.sc_id
        ? {
            id: r.sc_id,
            brand: r.sc_brand,
            model: r.sc_model,
            year: r.sc_year,
            priceUsd: r.sc_price,
            image: scImage,
            region: r.sc_region,
          }
        : null,
      isRead: Boolean(r.is_read),
      createdAt: r.created_at,
    };
  });
}

export function getAdminStats(): AdminStats {
  const users = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  const totalCars = db.prepare('SELECT COUNT(*) as cnt FROM cars').get() as { cnt: number };
  const approved = db.prepare(`SELECT COUNT(*) as cnt FROM cars WHERE status = 'approved'`).get() as { cnt: number };
  const pending = db.prepare(`SELECT COUNT(*) as cnt FROM cars WHERE status = 'pending'`).get() as { cnt: number };
  const flagged = db.prepare(`SELECT COUNT(*) as cnt FROM cars WHERE status = 'flagged'`).get() as { cnt: number };
  const demoCars = db.prepare('SELECT COUNT(*) as cnt FROM cars WHERE is_demo = 1').get() as { cnt: number };
  const realCars = db.prepare('SELECT COUNT(*) as cnt FROM cars WHERE is_demo = 0').get() as { cnt: number };
  const totalScans = db.prepare('SELECT COUNT(*) as cnt FROM ai_scans').get() as { cnt: number };
  const liveScans = db.prepare(`SELECT COUNT(*) as cnt FROM ai_scans WHERE mode = 'live_ai'`).get() as { cnt: number };
  const demoScans = db.prepare(`SELECT COUNT(*) as cnt FROM ai_scans WHERE mode = 'demo'`).get() as { cnt: number };
  const convs = db.prepare('SELECT COUNT(*) as cnt FROM conversations').get() as { cnt: number };

  return {
    totalUsers: users.cnt,
    totalListings: totalCars.cnt,
    approvedListings: approved.cnt,
    pendingListings: pending.cnt,
    flaggedListings: flagged.cnt,
    demoListings: demoCars.cnt,
    realListings: realCars.cnt,
    totalAiScans: totalScans.cnt,
    liveAiScans: liveScans.cnt,
    demoAiScans: demoScans.cnt,
    totalConversations: convs.cnt,
  };
}

export function getPlatformSettings(): PlatformSettings {
  const rows = db.prepare('SELECT key, value FROM platform_settings').all() as Array<{ key: string; value: string }>;
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    requireListingApproval: map.get('require_listing_approval') === 'true',
    allowNewRegistrations: map.get('allow_new_registrations') !== 'false',
    aiEnabled: map.get('ai_enabled') !== 'false',
  };
}

export function updatePlatformSettings(next: Partial<PlatformSettings>): PlatformSettings {
  const upsert = db.prepare(
    `INSERT INTO platform_settings (key, value, updated_at)
     VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  );
  if (typeof next.requireListingApproval === 'boolean') {
    upsert.run('require_listing_approval', String(next.requireListingApproval));
  }
  if (typeof next.allowNewRegistrations === 'boolean') {
    upsert.run('allow_new_registrations', String(next.allowNewRegistrations));
  }
  if (typeof next.aiEnabled === 'boolean') {
    upsert.run('ai_enabled', String(next.aiEnabled));
  }
  return getPlatformSettings();
}

export function recordAuditLog(params: {
  actorId: number | null;
  actorName: string;
  action: string;
  targetType: string;
  targetId?: string | number;
  details?: string;
}): void {
  db.prepare(
    `INSERT INTO audit_logs (actor_id, actor_name, action, target_type, target_id, details)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    params.actorId,
    params.actorName,
    params.action,
    params.targetType,
    String(params.targetId ?? ''),
    params.details ?? ''
  );
}

export function getAuditLogs(limit = 50): AuditLogEntry[] {
  const rows = db
    .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?')
    .all(limit) as Array<any>;
  return rows.map((r) => ({
    id: r.id,
    actorId: r.actor_id,
    actorName: r.actor_name,
    action: r.action,
    targetType: r.target_type,
    targetId: r.target_id,
    details: r.details,
    createdAt: r.created_at,
  }));
}

