import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { spawn } from 'child_process';
import multer from 'multer';
import ffmpegPath from 'ffmpeg-static';
import { fileURLToPath } from 'url';
import type { Request, Response, NextFunction } from 'express';
import { cacheManager } from './cache';
import {
  isValidUpiId,
  createRazorpayOrderApi,
  verifyRazorpaySignature,
  encryptSecret,
  decryptSecret
} from './paymentGateway';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env if present (Node 22+/24 built-in)
try {
  const envPath = path.join(__dirname, '..', '.env');
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }
} catch {
  // ignore if .env is not present
}

const app = express();
app.disable('x-powered-by');
const PORT = process.env.PORT || 5000;

const frontendOrigin = (() => {
  const raw = process.env.FRONTEND_URL?.trim();
  if (!raw) return '';
  try {
    return new URL(raw).origin;
  } catch {
    return raw.replace(/\/+$/, '');
  }
})();

const allowedOrigins = new Set([
  'http://localhost:3000',
  'http://localhost:5000',
  'http://localhost',
  'https://localhost',
  'capacitor://localhost',
  ...(frontendOrigin ? [frontendOrigin] : [])
]);

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.has(origin) ||
        /^http:\/\/192\.168\.\d+\.\d+:3000$/.test(origin)
      ) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true
  })
);
app.use(express.json({ limit: '1mb' }));

// Security Headers
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' https://checkout.razorpay.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://images.unsplash.com https://play.google.com; media-src 'self' blob:; frame-src 'self' blob: https://checkout.razorpay.com https://api.razorpay.com; object-src 'self' blob:; connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com; frame-ancestors 'none'"
  );
  next();
});

// Brotli (br) HTTP Response Compression Middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!acceptEncoding.includes('br')) {
    return next();
  }

  const originalJson = res.json.bind(res);
  res.json = ((body: any) => {
    const jsonStr = JSON.stringify(body);
    if (Buffer.byteLength(jsonStr) < 256) {
      return originalJson(body);
    }
    try {
      const compressed = zlib.brotliCompressSync(Buffer.from(jsonStr, 'utf-8'), {
        params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 }
      });
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', 'br');
      res.setHeader('Vary', 'Accept-Encoding');
      res.removeHeader('Content-Length');
      return res.send(compressed);
    } catch {
      return originalJson(body);
    }
  }) as any;

  next();
});

// Persistent JSON Database (Zero Mock / Dummy Data)
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const MAX_DOC_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB for PDF & Image
const MAX_VIDEO_SIZE_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB for Video
const MAX_CLASS_STORAGE_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB default per classroom

const ALLOWED_MIME_TYPES: Record<string, { ext: string; mediaType: 'pdf' | 'video' | 'image'; label: string }> = {
  'application/pdf': { ext: '.pdf', mediaType: 'pdf', label: 'PDF Document' },
  'video/mp4': { ext: '.mp4', mediaType: 'video', label: 'Video Note' },
  'video/webm': { ext: '.webm', mediaType: 'video', label: 'Video Note' },
  'video/ogg': { ext: '.ogv', mediaType: 'video', label: 'Video Note' },
  'video/quicktime': { ext: '.mov', mediaType: 'video', label: 'Video Note' },
  'video/x-matroska': { ext: '.mkv', mediaType: 'video', label: 'Video Note' },
  'video/x-msvideo': { ext: '.avi', mediaType: 'video', label: 'Video Note' },
  'video/avi': { ext: '.avi', mediaType: 'video', label: 'Video Note' },
  'video/x-m4v': { ext: '.m4v', mediaType: 'video', label: 'Video Note' },
  'video/3gpp': { ext: '.3gp', mediaType: 'video', label: 'Video Note' },
  'video/mpeg': { ext: '.mpeg', mediaType: 'video', label: 'Video Note' },
  'image/png': { ext: '.png', mediaType: 'image', label: 'Image Note' },
  'image/jpeg': { ext: '.jpg', mediaType: 'image', label: 'Image Note' },
  'image/webp': { ext: '.webp', mediaType: 'image', label: 'Image Note' },
  'image/gif': { ext: '.gif', mediaType: 'image', label: 'Image Note' }
};

const EXT_FALLBACK_MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ogv': 'video/ogg',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.m4v': 'video/x-m4v',
  '.3gp': 'video/3gpp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif'
};

function resolveUploadMime(file: Express.Multer.File): string {
  if (ALLOWED_MIME_TYPES[file.mimetype]) return file.mimetype;
  if (file.mimetype === 'application/octet-stream' || !file.mimetype) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (EXT_FALLBACK_MIME[ext]) return EXT_FALLBACK_MIME[ext];
  }
  return file.mimetype;
}

const noteUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      cb(null, UPLOADS_DIR);
    },
    filename: (_req, file, cb) => {
      const resolvedMime = resolveUploadMime(file);
      const meta = ALLOWED_MIME_TYPES[resolvedMime];
      const ext = meta?.ext || '';
      cb(null, `${crypto.randomBytes(16).toString('hex')}${ext}`);
    }
  }),
  limits: { fileSize: MAX_VIDEO_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    const resolvedMime = resolveUploadMime(file);
    if (!ALLOWED_MIME_TYPES[resolvedMime]) {
      return cb(new Error('Unsupported file type. Only PDF, Video, and Image files are allowed.'));
    }
    cb(null, true);
  }
});

type FeatureKey =
  | 'live-class'
  | 'recording'
  | 'fees'
  | 'study-material'
  | 'test'
  | 'chat'
  | 'homework'
  | 'doubts'
  | 'downloads'
  | 'sell-courses';

type PlanId =
  | 'starter'
  | 'basic_monthly'
  | 'basic_annual'
  | 'pro'
  | 'pro_annual'
  | 'enterprise'
  | 'enterprise_annual';

const ALL_FEATURES: FeatureKey[] = [
  'live-class',
  'recording',
  'fees',
  'study-material',
  'test',
  'chat',
  'homework',
  'doubts',
  'downloads',
  'sell-courses'
];

const PLAN_CATALOG: Record<
  PlanId,
  {
    id: PlanId;
    name: string;
    billingCycle: 'free' | 'monthly' | 'annual';
    priceINR: number;
    originalPriceINR?: number;
    storageGB: number;
    storageLimitBytes: number;
    maxCourses: number;
    features: FeatureKey[];
    priceLabel: string;
    badge?: string;
  }
> = {
  starter: {
    id: 'starter',
    name: 'Free Starter',
    billingCycle: 'free',
    priceINR: 0,
    storageGB: 1,
    storageLimitBytes: 1 * 1024 * 1024 * 1024,
    maxCourses: 1,
    features: ['study-material', 'chat', 'homework'],
    priceLabel: '₹0 / month'
  },
  basic_monthly: {
    id: 'basic_monthly',
    name: 'Basic Monthly',
    billingCycle: 'monthly',
    priceINR: 199,
    storageGB: 5,
    storageLimitBytes: 5 * 1024 * 1024 * 1024,
    maxCourses: 3,
    features: ['study-material', 'chat', 'homework', 'test'],
    priceLabel: '₹199 / month'
  },
  basic_annual: {
    id: 'basic_annual',
    name: 'Basic Annual',
    billingCycle: 'annual',
    priceINR: 1908,
    originalPriceINR: 2388,
    storageGB: 5,
    storageLimitBytes: 5 * 1024 * 1024 * 1024,
    maxCourses: 3,
    features: ['study-material', 'chat', 'homework', 'test'],
    priceLabel: '₹1,908 / year',
    badge: 'Save 20%'
  },
  pro: {
    id: 'pro',
    name: 'Pro Educator Monthly',
    billingCycle: 'monthly',
    priceINR: 399,
    storageGB: 10,
    storageLimitBytes: 10 * 1024 * 1024 * 1024,
    maxCourses: 10,
    features: ['study-material', 'chat', 'homework', 'live-class', 'recording', 'test', 'sell-courses'],
    priceLabel: '₹399 / month',
    badge: 'Popular'
  },
  pro_annual: {
    id: 'pro_annual',
    name: 'Pro Educator Annual',
    billingCycle: 'annual',
    priceINR: 3828,
    originalPriceINR: 4788,
    storageGB: 10,
    storageLimitBytes: 10 * 1024 * 1024 * 1024,
    maxCourses: 10,
    features: ['study-material', 'chat', 'homework', 'live-class', 'recording', 'test', 'sell-courses'],
    priceLabel: '₹3,828 / year',
    badge: 'Save 20%'
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise Monthly',
    billingCycle: 'monthly',
    priceINR: 999,
    storageGB: 50,
    storageLimitBytes: 50 * 1024 * 1024 * 1024,
    maxCourses: 100,
    features: [...ALL_FEATURES],
    priceLabel: '₹999 / month'
  },
  enterprise_annual: {
    id: 'enterprise_annual',
    name: 'Enterprise Annual',
    billingCycle: 'annual',
    priceINR: 9588,
    originalPriceINR: 11988,
    storageGB: 50,
    storageLimitBytes: 50 * 1024 * 1024 * 1024,
    maxCourses: 100,
    features: [...ALL_FEATURES],
    priceLabel: '₹9,588 / year',
    badge: 'Best Value'
  }
};

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  authProvider?: 'local' | 'google';
  onboardingCompleted?: boolean;
  status?: 'active' | 'suspended';
  verified?: boolean;
  planId?: PlanId;
  storageLimitBytes?: number;
  enabledFeatures?: FeatureKey[];
  referralCode?: string;
  referredBy?: string;
  walletCredits?: number;
  referralCount?: number;
  paymentProfile?: {
    upiId: string;
    payeeName: string;
    qrCodeFileId?: string;
    merchantCode?: string;
    razorpayKeyId?: string;
    razorpayKeySecretEnc?: string;
    usePlatformGateway?: boolean;
  };
  enrolledCourses?: {
    courseId: string;
    enrollmentId: string;
    title: string;
    teacherId: string;
    teacherName: string;
    classroomId?: string;
    enrolledAt: string;
  }[];
  role: string;
  rollNo: string;
  targetExam: string;
  dob?: string;
  createdAt: string;
}

interface SessionEntry {
  userId: string;
  expiresAt: number;
}

interface DatabaseSchema {
  users: StoredUser[];
  sessions: Record<string, SessionEntry | string>;
  userActiveClassrooms: Record<string, string>;
  profile: {
    name: string;
    rollNo: string;
    role: string;
    targetExam: string;
    email: string;
    dob?: string;
  } | null;
  classrooms: any[];
  feedback: any[];
  studyFolders: any[];
  studySubfolders: any[];
  studyDocuments: any[];
  notebookDocuments: Record<string, any>;
  liveClasses: any[];
  recordings: any[];
  fees: {
    totalFee: number;
    paidFee: number;
    pendingFee: number;
    currency: string;
    installments: any[];
  };
  tests: any[];
  chatMessages: any[];
  homework: any[];
  doubts: any[];
  announcements: any[];
  coupons?: any[];
  courses?: any[];
  notifications?: any[];
  customPlans?: Record<string, any>;
  payments?: any[];
  teacherPayouts?: any[];
  paymentSettings?: {
    upiId: string;
    payeeName: string;
    manualUpiEnabled: boolean;
    platformCommissionPct?: number;
  };
  appLinks?: {
    playStoreUrl: string;
    apkDownloadUrl?: string;
  };
}

const emptyDatabase: DatabaseSchema = {
  users: [],
  sessions: {},
  userActiveClassrooms: {},
  profile: null,
  classrooms: [],
  feedback: [],
  studyFolders: [],
  studySubfolders: [],
  studyDocuments: [],
  notebookDocuments: {},
  liveClasses: [],
  recordings: [],
  fees: {
    totalFee: 0,
    paidFee: 0,
    pendingFee: 0,
    currency: '₹',
    installments: []
  },
  tests: [],
  chatMessages: [],
  homework: [],
  doubts: [],
  announcements: [],
  coupons: [],
  courses: [],
  notifications: [],
  customPlans: {},
  payments: [],
  paymentSettings: {
    upiId: '',
    payeeName: 'Educare',
    manualUpiEnabled: true
  }
};

function ensureDb(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(emptyDatabase, null, 2), 'utf-8');
    return structuredClone(emptyDatabase);
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return { ...structuredClone(emptyDatabase), ...JSON.parse(raw) };
  } catch {
    return structuredClone(emptyDatabase);
  }
}

let db: DatabaseSchema = ensureDb();

function saveDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

function formatToday(): string {
  return new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric'
  }).replace(',', '');
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const keyBuf = Buffer.from(key, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  return keyBuf.length === derivedBuf.length && crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function getActivePlanCatalog(): typeof PLAN_CATALOG {
  const result: any = { ...PLAN_CATALOG };
  const overrides = db?.customPlans || {};
  for (const key of Object.keys(result)) {
    if (overrides[key]) {
      result[key] = { ...result[key], ...overrides[key] };
    }
  }
  return result;
}

function getEffectiveTeacherPlan(u: StoredUser) {
  const catalog = getActivePlanCatalog();
  const planId: PlanId = u.planId && catalog[u.planId] ? u.planId : 'pro';
  const plan = catalog[planId];
  const storageLimitBytes =
    typeof u.storageLimitBytes === 'number' && u.storageLimitBytes > 0
      ? u.storageLimitBytes
      : plan.storageLimitBytes;
  const enabledFeatures =
    Array.isArray(u.enabledFeatures) ? u.enabledFeatures : [...plan.features];
  return { planId, storageLimitBytes, enabledFeatures };
}

function ensureReferralCode(u: StoredUser): string {
  if (!u.referralCode) {
    const clean = u.id.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase();
    u.referralCode = `EDU${clean || crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  }
  return u.referralCode;
}

function sanitizeUser(u: StoredUser) {
  const planInfo = getEffectiveTeacherPlan(u);
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    rollNo: u.rollNo,
    targetExam: u.targetExam,
    dob: u.dob || '',
    status: u.status || 'active',
    verified: Boolean(u.verified),
    planId: planInfo.planId,
    storageLimitBytes: planInfo.storageLimitBytes,
    enabledFeatures: planInfo.enabledFeatures,
    referralCode: ensureReferralCode(u),
    walletCredits: Number(u.walletCredits || 0),
    referralCount: Number(u.referralCount || 0),
    onboardingCompleted: u.onboardingCompleted !== false,
    createdAt: u.createdAt
  };
}

function getTokenFromReq(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  if (
    req.method === 'GET' &&
    (req.path.startsWith('/uploads/') ||
      req.path === '/notifications/stream' ||
      /^\/teachers\/[^/]+\/qr$/.test(req.path) ||
      /^\/live-classes\/[^/]+\/events$/.test(req.path) ||
      /^\/live-classes\/[^/]+\/presentation-file\/[^/]+$/.test(req.path) ||
      /^\/recordings\/[^/]+\/stream$/.test(req.path)) &&
    typeof req.query.token === 'string' &&
    req.query.token.trim()
  ) {
    return req.query.token.trim();
  }
  return null;
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function resolveSessionUser(token: string | null): StoredUser | null {
  if (!token) return null;
  const entry = db.sessions[token];
  if (!entry) return null;
  const userId = typeof entry === 'string' ? entry : entry.userId;
  if (typeof entry !== 'string' && entry.expiresAt < Date.now()) {
    delete db.sessions[token];
    saveDb();
    return null;
  }
  return db.users.find(u => u.id === userId) || null;
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = resolveSessionUser(getTokenFromReq(req));
  if (!user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (user.status === 'suspended') {
    return res.status(403).json({ error: 'Your account has been suspended by the Platform Owner.' });
  }
  if (
    user.onboardingCompleted === false &&
    req.path !== '/auth/complete-onboarding' &&
    req.path !== '/auth/me' &&
    req.path !== '/auth/logout'
  ) {
    return res.status(403).json({ error: 'Please complete profile onboarding first' });
  }
  (req as any).user = user;
  next();
}

function requireTeacher(req: Request, res: Response, next: NextFunction) {
  const user = (req as any).user as StoredUser | undefined;
  if (!user || user.role !== 'Teacher') {
    return res.status(403).json({ error: 'Teacher role required for this action' });
  }
  next();
}

function requireTeacherFeature(feature: FeatureKey) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user as StoredUser | undefined;
    if (!user || user.role !== 'Teacher') {
      return res.status(403).json({ error: 'Teacher role required for this action' });
    }
    const { enabledFeatures } = getEffectiveTeacherPlan(user);
    if (!enabledFeatures.includes(feature)) {
      return res.status(403).json({
        error: `The "${feature}" feature is not enabled on your current plan. Contact the Platform Owner to upgrade.`
      });
    }
    next();
  };
}

function requireOwner(req: Request, res: Response, next: NextFunction) {
  const user = (req as any).user as StoredUser | undefined;
  if (!user || user.role !== 'Owner') {
    return res.status(403).json({ error: 'Platform Owner access required' });
  }
  next();
}

// Simple in-memory rate limiter for auth routes
const authAttempts = new Map<string, { count: number; resetAt: number }>();
function authRateLimiter(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  if (authAttempts.size > 1000) {
    for (const [k, v] of authAttempts.entries()) {
      if (v.resetAt < now) authAttempts.delete(k);
    }
  }
  const record = authAttempts.get(ip);
  if (!record || record.resetAt < now) {
    authAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return next();
  }
  if (record.count >= 30) {
    return res.status(429).json({ error: 'Too many authentication attempts. Please try again later.' });
  }
  record.count += 1;
  next();
}

const apiAttempts = new Map<string, { count: number; resetAt: number }>();
function apiRateLimiter(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  if (apiAttempts.size > 1000) {
    for (const [k, v] of apiAttempts.entries()) {
      if (v.resetAt < now) apiAttempts.delete(k);
    }
  }
  const record = apiAttempts.get(ip);
  if (!record || record.resetAt < now) {
    apiAttempts.set(ip, { count: 1, resetAt: now + 60 * 1000 });
    return next();
  }
  if (record.count >= 180) {
    return res.status(429).json({ error: 'Rate limit exceeded. Please slow down.' });
  }
  record.count += 1;
  next();
}

app.use('/api', apiRateLimiter);

// ================= API ROUTES =================

// API Root status
app.get('/api', (_req: Request, res: Response) => {
  res.json({
    name: 'Educare API',
    status: 'ok',
    health: '/api/health',
    frontend: process.env.FRONTEND_URL || 'http://localhost:3000'
  });
});

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

app.get('/api/app-links', (_req: Request, res: Response) => {
  res.json({
    playStoreUrl: db.appLinks?.playStoreUrl || '',
    apkDownloadUrl: db.appLinks?.apkDownloadUrl || ''
  });
});

// Auth: Signup
app.post('/api/auth/signup', authRateLimiter, (req: Request, res: Response) => {
  const { name, email, password, role, rollNo, targetExam, dob } = req.body;
  if (!name?.trim() || !email?.trim() || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required' });
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) {
    return res.status(400).json({ error: 'Please enter a valid email address' });
  }
  if (String(password).length < 6 || String(password).length > 128) {
    return res.status(400).json({ error: 'Password must be between 6 and 128 characters' });
  }
  const cleanDob = typeof dob === 'string' ? dob.trim() : '';
  if (cleanDob && !/^\d{4}-\d{2}-\d{2}$/.test(cleanDob)) {
    return res.status(400).json({ error: 'Invalid Date of Birth format. Use YYYY-MM-DD.' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (db.users.some(u => u.email === normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  const isTeacherRole = role === 'Teacher';
  const newUser: StoredUser = {
    id: `usr-${Date.now()}`,
    name: name.trim(),
    email: normalizedEmail,
    passwordHash: hashPassword(String(password)),
    role: isTeacherRole ? 'Teacher' : 'Student',
    rollNo: isTeacherRole ? '' : (rollNo?.trim() || ''),
    targetExam: isTeacherRole ? '' : (targetExam?.trim() || ''),
    dob: isTeacherRole ? '' : cleanDob,
    createdAt: new Date().toISOString()
  };

  db.users.push(newUser);
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions[token] = { userId: newUser.id, expiresAt: Date.now() + SESSION_TTL_MS };
  db.profile = {
    name: newUser.name,
    rollNo: newUser.rollNo,
    role: newUser.role,
    targetExam: newUser.targetExam,
    email: newUser.email,
    dob: newUser.dob || ''
  };
  saveDb();

  res.json({ success: true, token, user: sanitizeUser(newUser) });
});

// Auth: Login
app.post('/api/auth/login', authRateLimiter, (req: Request, res: Response) => {
  const { email, password } = req.body;
  if (!email?.trim() || !password || String(password).length > 128) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users.find(u => u.email === normalizedEmail);
  if (!user || !verifyPassword(String(password), user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  if (user.status === 'suspended') {
    return res.status(403).json({ error: 'Your account has been suspended by the Platform Owner.' });
  }

  const token = crypto.randomBytes(32).toString('hex');
  db.sessions[token] = { userId: user.id, expiresAt: Date.now() + SESSION_TTL_MS };
  db.profile = {
    name: user.name,
    rollNo: user.rollNo,
    role: user.role,
    targetExam: user.targetExam,
    email: user.email
  };
  saveDb();

  res.json({ success: true, token, user: sanitizeUser(user) });
});

// Auth: Current Session User
app.get('/api/auth/me', (req: Request, res: Response) => {
  const user = resolveSessionUser(getTokenFromReq(req));
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  res.json({ user: sanitizeUser(user) });
});

// Auth: Logout
app.post('/api/auth/logout', (req: Request, res: Response) => {
  const token = getTokenFromReq(req);
  if (token && db.sessions[token]) {
    delete db.sessions[token];
    saveDb();
  }
  res.json({ success: true });
});

// Auth: Google OAuth 2.0
const oauthStates = new Map<string, number>();

function getGoogleOAuthConfig() {
  return {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    redirectUri: process.env.GOOGLE_REDIRECT_URI || `http://localhost:${PORT}/api/auth/google/callback`,
    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000'
  };
}

app.get('/api/auth/google/config', (_req: Request, res: Response) => {
  const { clientId, clientSecret } = getGoogleOAuthConfig();
  res.json({ enabled: Boolean(clientId && clientSecret) });
});

app.get('/api/auth/google', authRateLimiter, (_req: Request, res: Response) => {
  const { clientId, clientSecret, redirectUri } = getGoogleOAuthConfig();
  if (!clientId || !clientSecret) {
    return res.status(503).json({
      error: 'Google Sign-In is currently unavailable.'
    });
  }

  const now = Date.now();
  if (oauthStates.size > 500) {
    for (const [k, exp] of oauthStates.entries()) {
      if (exp < now) oauthStates.delete(k);
    }
  }

  const state = crypto.randomBytes(24).toString('hex');
  oauthStates.set(state, now + 10 * 60 * 1000);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'online',
    prompt: 'select_account'
  });

  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

app.get('/api/auth/google/callback', async (req: Request, res: Response) => {
  const { clientId, clientSecret, redirectUri, frontendUrl } = getGoogleOAuthConfig();
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const oauthError = typeof req.query.error === 'string' ? req.query.error : '';

  if (oauthError) {
    return res.redirect(`${frontendUrl}/#auth_error=${encodeURIComponent('Google sign-in was cancelled.')}`);
  }

  const stateExpiry = oauthStates.get(state);
  oauthStates.delete(state);
  if (!state || !stateExpiry || stateExpiry < Date.now()) {
    return res.redirect(`${frontendUrl}/#auth_error=${encodeURIComponent('Invalid or expired OAuth state.')}`);
  }

  if (!code || !clientId || !clientSecret) {
    return res.redirect(`${frontendUrl}/#auth_error=${encodeURIComponent('Missing Google OAuth authorization code or config.')}`);
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code'
      })
    });

    if (!tokenRes.ok) {
      return res.redirect(`${frontendUrl}/#auth_error=${encodeURIComponent('Failed to exchange Google authorization code.')}`);
    }

    const tokenData: any = await tokenRes.json();
    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });

    if (!userRes.ok) {
      return res.redirect(`${frontendUrl}/#auth_error=${encodeURIComponent('Failed to fetch Google user profile.')}`);
    }

    const googleUser: any = await userRes.json();
    if (!googleUser.email || googleUser.email_verified === false) {
      return res.redirect(`${frontendUrl}/#auth_error=${encodeURIComponent('Google account email is not verified.')}`);
    }

    const normalizedEmail = String(googleUser.email).trim().toLowerCase();
    let user = db.users.find(u => u.email === normalizedEmail);
    if (!user) {
      user = {
        id: `usr-${Date.now()}`,
        name: String(googleUser.name || normalizedEmail.split('@')[0]).trim(),
        email: normalizedEmail,
        passwordHash: '',
        authProvider: 'google',
        onboardingCompleted: false,
        role: 'Student',
        rollNo: '',
        targetExam: '',
        createdAt: new Date().toISOString()
      };
      db.users.push(user);
    }

    const sessionToken = crypto.randomBytes(32).toString('hex');
    db.sessions[sessionToken] = { userId: user.id, expiresAt: Date.now() + SESSION_TTL_MS };
    db.profile = {
      name: user.name,
      rollNo: user.rollNo,
      role: user.role,
      targetExam: user.targetExam,
      email: user.email
    };
    saveDb();

    return res.redirect(`${frontendUrl}/#google_token=${encodeURIComponent(sessionToken)}`);
  } catch {
    return res.redirect(`${frontendUrl}/#auth_error=${encodeURIComponent('Google authentication error.')}`);
  }
});

// Owner: Check if initial Platform Owner exists
app.get('/api/owner/setup-status', (_req: Request, res: Response) => {
  const hasOwner = db.users.some(u => u.role === 'Owner');
  res.json({ hasOwner });
});

// Owner: One-time initial Platform Owner account setup (locked permanently once an Owner exists)
app.post('/api/owner/setup', authRateLimiter, (req: Request, res: Response) => {
  if (db.users.some(u => u.role === 'Owner')) {
    return res.status(403).json({ error: 'Platform Owner is already configured. Please sign in.' });
  }
  const { name, email, password } = req.body;
  if (!name?.trim() || !email?.trim() || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required' });
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) {
    return res.status(400).json({ error: 'Please enter a valid email address' });
  }
  if (String(password).length < 6 || String(password).length > 128) {
    return res.status(400).json({ error: 'Password must be between 6 and 128 characters' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (db.users.some(u => u.email === normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  const ownerUser: StoredUser = {
    id: `own-${Date.now()}`,
    name: name.trim().slice(0, 100),
    email: normalizedEmail,
    passwordHash: hashPassword(String(password)),
    authProvider: 'local',
    onboardingCompleted: true,
    status: 'active',
    verified: true,
    role: 'Owner',
    rollNo: 'OWNER',
    targetExam: 'Platform Administration',
    createdAt: new Date().toISOString()
  };

  db.users.push(ownerUser);
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions[token] = { userId: ownerUser.id, expiresAt: Date.now() + SESSION_TTL_MS };
  saveDb();

  res.json({ success: true, token, user: sanitizeUser(ownerUser) });
});

// Require authentication for all remaining /api/* routes
app.use('/api', requireAuth);

// Announcements (readable by all authenticated users)
app.get('/api/announcements', (_req: Request, res: Response) => {
  res.json({ announcements: db.announcements || [] });
});

// Platform Owner Endpoints (strictly requireOwner)
app.get('/api/owner/overview', requireOwner, (_req: Request, res: Response) => {
  const students = db.users.filter(u => u.role === 'Student');
  const teachers = db.users.filter(u => u.role === 'Teacher');
  const totalFeedback = db.feedback.length;
  const avgRating = totalFeedback
    ? Number((db.feedback.reduce((acc, f) => acc + (Number(f.stars) || 0), 0) / totalFeedback).toFixed(1))
    : 0;

  res.json({
    stats: {
      totalUsers: db.users.length,
      totalStudents: students.length,
      totalTeachers: teachers.length,
      totalClassrooms: db.classrooms.length,
      totalFolders: db.studyFolders.length,
      totalLiveClasses: db.liveClasses.length,
      totalTests: db.tests.length,
      totalHomework: db.homework.length,
      totalDoubts: db.doubts.length,
      totalFee: db.fees.totalFee,
      paidFee: db.fees.paidFee,
      pendingFee: db.fees.pendingFee,
      averageRating: avgRating,
      totalFeedback
    },
    users: db.users.map(sanitizeUser),
    classrooms: db.classrooms,
    feedback: db.feedback,
    fees: db.fees,
    chats: db.chatMessages,
    announcements: db.announcements || []
  });
});

// Platform Owner: Get available plans
app.get('/api/owner/plans', requireOwner, (_req: Request, res: Response) => {
  res.json({ plans: Object.values(getActivePlanCatalog()), allFeatures: ALL_FEATURES });
});

// Platform Owner: Edit any Monthly/Annual plan globally
app.patch('/api/owner/plans/:planId', requireOwner, (req: Request, res: Response) => {
  const planId = String(req.params.planId) as PlanId;
  const base = PLAN_CATALOG[planId];
  if (!base) return res.status(404).json({ error: 'Plan not found' });

  const catalog = getActivePlanCatalog();
  const current = catalog[planId];
  const { name, priceINR, originalPriceINR, storageGB, maxCourses, badge, features } = req.body || {};

  const nextPrice = priceINR !== undefined ? Math.max(0, Math.round(Number(priceINR) || 0)) : current.priceINR;
  const nextMaxCourses =
    maxCourses !== undefined ? Math.max(1, Math.min(1000, Math.round(Number(maxCourses) || 1))) : current.maxCourses || 1;
  const nextStorageGB =
    storageGB !== undefined ? Math.max(1, Math.min(1000, Math.round(Number(storageGB) || current.storageGB))) : current.storageGB;
  const periodLabel = current.billingCycle === 'annual' ? 'year' : 'month';
  const nextPriceLabel = `₹${nextPrice.toLocaleString('en-IN')} / ${periodLabel}`;

  const updated = {
    ...current,
    name: typeof name === 'string' && name.trim() ? name.trim().slice(0, 60) : current.name,
    priceINR: nextPrice,
    originalPriceINR:
      originalPriceINR !== undefined && Number(originalPriceINR) > 0
        ? Math.round(Number(originalPriceINR))
        : current.originalPriceINR,
    storageGB: nextStorageGB,
    storageLimitBytes: nextStorageGB * 1024 * 1024 * 1024,
    priceLabel: nextPriceLabel,
    badge: typeof badge === 'string' ? badge.trim().slice(0, 24) : current.badge,
    maxCourses: nextMaxCourses,
    features: Array.isArray(features) ? features.filter((f: any) => ALL_FEATURES.includes(f)) : current.features
  };

  db.customPlans = db.customPlans || {};
  db.customPlans[planId] = updated;
  saveDb();
  res.json({ success: true, plan: updated, plans: Object.values(getActivePlanCatalog()) });
});

// Platform Owner: Assign plan, storage limit (GB), and enabled features to a Teacher
app.post('/api/owner/teachers/:id/plan', requireOwner, (req: Request, res: Response) => {
  const id = String(req.params.id);
  const target = db.users.find(u => u.id === id);
  if (!target) return res.status(404).json({ error: 'Teacher not found' });
  if (target.role !== 'Teacher') {
    return res.status(400).json({ error: 'Plans and storage quotas apply to Teacher accounts' });
  }

  const { planId, storageGB, enabledFeatures } = req.body;
  const resolvedPlanId: PlanId =
    planId && PLAN_CATALOG[planId as PlanId] ? (planId as PlanId) : target.planId || 'pro';
  const planPreset = PLAN_CATALOG[resolvedPlanId];

  const numericGB = Number(storageGB);
  const nextStorageBytes =
    Number.isFinite(numericGB) && numericGB >= 1 && numericGB <= 500
      ? Math.round(numericGB * 1024 * 1024 * 1024)
      : planPreset.storageLimitBytes;

  const nextFeatures: FeatureKey[] = Array.isArray(enabledFeatures)
    ? enabledFeatures.filter((f: any) => ALL_FEATURES.includes(f))
    : [...planPreset.features];

  target.planId = resolvedPlanId;
  target.storageLimitBytes = nextStorageBytes;
  target.enabledFeatures = nextFeatures;
  saveDb();

  res.json({ success: true, user: sanitizeUser(target) });
});

app.post('/api/owner/users/:id/status', requireOwner, (req: Request, res: Response) => {
  const id = String(req.params.id);
  const { status } = req.body;
  const target = db.users.find(u => u.id === id);
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.role === 'Owner') return res.status(400).json({ error: 'Cannot suspend Platform Owner' });

  target.status = status === 'suspended' ? 'suspended' : 'active';
  if (target.status === 'suspended') {
    for (const [tok, entry] of Object.entries(db.sessions)) {
      const uid = typeof entry === 'string' ? entry : entry.userId;
      if (uid === target.id) delete db.sessions[tok];
    }
  }
  saveDb();
  res.json({ success: true, user: sanitizeUser(target) });
});

app.post('/api/owner/users/:id/verify', requireOwner, (req: Request, res: Response) => {
  const id = String(req.params.id);
  const target = db.users.find(u => u.id === id);
  if (!target) return res.status(404).json({ error: 'User not found' });
  target.verified = !target.verified;
  saveDb();
  res.json({ success: true, user: sanitizeUser(target) });
});

app.delete('/api/owner/users/:id', requireOwner, (req: Request, res: Response) => {
  const id = String(req.params.id);
  const target = db.users.find(u => u.id === id);
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.role === 'Owner') return res.status(400).json({ error: 'Cannot delete Platform Owner' });

  db.users = db.users.filter(u => u.id !== id);
  for (const [tok, entry] of Object.entries(db.sessions)) {
    const uid = typeof entry === 'string' ? entry : entry.userId;
    if (uid === id) delete db.sessions[tok];
  }
  saveDb();
  res.json({ success: true });
});

app.delete('/api/owner/chats/:id', requireOwner, (req: Request, res: Response) => {
  const id = String(req.params.id);
  db.chatMessages = db.chatMessages.filter(m => m.id !== id);
  saveDb();
  res.json({ success: true });
});

app.post('/api/owner/announcements', requireOwner, (req: Request, res: Response) => {
  const { title, message } = req.body;
  if (!title?.trim() || !message?.trim()) {
    return res.status(400).json({ error: 'Title and message are required' });
  }
  const authUser = (req as any).user as StoredUser;
  const ann = {
    id: `ann-${Date.now()}`,
    title: String(title).trim().slice(0, 120),
    message: String(message).trim().slice(0, 1000),
    createdAt: formatToday(),
    createdBy: authUser.name
  };
  db.announcements = db.announcements || [];
  db.announcements.unshift(ann);
  saveDb();
  res.json({ success: true, announcement: ann });
});

app.delete('/api/owner/announcements/:id', requireOwner, (req: Request, res: Response) => {
  const id = String(req.params.id);
  db.announcements = (db.announcements || []).filter(a => a.id !== id);
  saveDb();
  res.json({ success: true });
});

app.get('/api/owner/system-status', requireOwner, (_req: Request, res: Response) => {
  const docsWithFiles = db.studyDocuments.filter(d => d.fileId);
  const totalRawBytes = docsWithFiles.reduce((sum, d) => sum + (Number(d.rawSizeBytes) || Number(d.compressedSize) || 0), 0);
  const totalStoredBytes = docsWithFiles.reduce((sum, d) => sum + (Number(d.compressedSize) || Number(d.rawSizeBytes) || 0), 0);
  const compressedCount = docsWithFiles.filter(d => d.compressed || d.videoOptimized).length;

  res.json({
    success: true,
    cache: cacheManager.getStats(),
    storage: {
      totalFiles: docsWithFiles.length,
      compressedCount,
      totalRawBytes,
      totalStoredBytes,
      bytesSaved: Math.max(0, totalRawBytes - totalStoredBytes)
    },
    services: {
      database: 'online',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim()),
      googleAuthConfigured: Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim())
    },
    liveClasses: db.liveClasses.map(l => ({
      id: l.id,
      title: l.title,
      teacher: l.teacher,
      subject: l.subject,
      status: l.status,
      viewerCount: l.viewerCount || 0,
      time: l.time
    })),
    classrooms: db.classrooms.map(c => ({
      id: c.id,
      name: c.name,
      code: c.code,
      studentCount: c.studentCount || 0,
      storageUsedBytes: getClassroomStorageUsedBytes(c.id),
      storageLimitBytes: getClassroomStorageLimitBytes(c)
    }))
  });
});

app.post('/api/owner/live-classes/:liveId/end', requireOwner, (req: Request, res: Response) => {
  const liveId = String(req.params.liveId);
  const liveCls = db.liveClasses.find(l => l.id === liveId);
  if (!liveCls) return res.status(404).json({ error: 'Live class not found' });
  liveCls.status = 'completed';
  liveCls.viewerCount = 0;
  const room = liveRooms.get(liveId);
  if (room) {
    room.isBroadcasting = false;
    room.hostPeerId = null;
    broadcastRoom(room, 'class-ended', { by: 'Platform Admin' });
  }
  saveDb();
  res.json({ success: true });
});

// Auth: Complete Google OAuth Onboarding (Role & Profile Form)
app.post('/api/auth/complete-onboarding', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  if (authUser.onboardingCompleted !== false) {
    return res.status(400).json({ error: 'Onboarding already completed' });
  }
  const { name, role, rollNo, targetExam } = req.body;
  if (!name?.trim()) {
    return res.status(400).json({ error: 'Full name is required' });
  }

  authUser.name = name.trim().slice(0, 100);
  authUser.role = role === 'Teacher' ? 'Teacher' : 'Student';
  authUser.rollNo = (rollNo?.trim() || '').slice(0, 40);
  authUser.targetExam = (targetExam?.trim() || '').slice(0, 100);
  authUser.onboardingCompleted = true;

  db.profile = {
    name: authUser.name,
    rollNo: authUser.rollNo,
    role: authUser.role,
    targetExam: authUser.targetExam,
    email: authUser.email
  };
  saveDb();

  res.json({ success: true, user: sanitizeUser(authUser) });
});

// Auth: Delete own account
app.delete('/api/auth/account', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  db.users = db.users.filter(u => u.id !== authUser.id);
  for (const [tok, entry] of Object.entries(db.sessions)) {
    const uid = typeof entry === 'string' ? entry : entry.userId;
    if (uid === authUser.id) delete db.sessions[tok];
  }
  if (db.profile?.email === authUser.email) {
    db.profile = null;
  }
  saveDb();
  res.json({ success: true });
});

// 0. Profile
app.get('/api/profile', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser | undefined;
  if (authUser) {
    return res.json({
      profile: {
        name: authUser.name,
        rollNo: authUser.rollNo,
        role: authUser.role,
        targetExam: authUser.targetExam,
        email: authUser.email,
        dob: authUser.dob || ''
      }
    });
  }
  res.json({ profile: db.profile });
});

app.post('/api/profile', (req: Request, res: Response) => {
  const { name, rollNo, targetExam, email, dob } = req.body;
  if (!name?.trim()) {
    return res.status(400).json({ error: 'Name is required' });
  }
  const cleanDob = typeof dob === 'string' ? dob.trim() : '';
  if (cleanDob && !/^\d{4}-\d{2}-\d{2}$/.test(cleanDob)) {
    return res.status(400).json({ error: 'Invalid Date of Birth format. Use YYYY-MM-DD.' });
  }
  const authUser = (req as any).user as StoredUser | undefined;
  const updatedProfile = {
    name: name.trim(),
    rollNo: rollNo?.trim() || '',
    role: authUser?.role || 'Student',
    targetExam: targetExam?.trim() || '',
    email: email?.trim() || authUser?.email || '',
    dob: cleanDob
  };
  db.profile = updatedProfile;

  if (authUser) {
    authUser.name = updatedProfile.name;
    authUser.rollNo = updatedProfile.rollNo;
    authUser.targetExam = updatedProfile.targetExam;
    authUser.dob = updatedProfile.dob;
    if (updatedProfile.email) authUser.email = updatedProfile.email.toLowerCase();
  }

  saveDb();
  res.json({ success: true, profile: updatedProfile });
});

function getUserClassrooms(userId: string) {
  return db.classrooms.filter(
    c => c.ownerId === userId || (Array.isArray(c.memberIds) && c.memberIds.includes(userId))
  );
}

function getUserActiveClassroomId(userId: string): string | null {
  const userClasses = getUserClassrooms(userId);
  const saved = db.userActiveClassrooms?.[userId];
  if (saved && userClasses.some(c => c.id === saved)) {
    return saved;
  }
  return userClasses[0]?.id || null;
}

function canAccessClassroom(userId: string, classroomId?: string): boolean {
  if (!classroomId) return false;
  const cls = db.classrooms.find(c => c.id === classroomId);
  if (!cls) return false;
  return cls.ownerId === userId || (Array.isArray(cls.memberIds) && cls.memberIds.includes(userId));
}

function runFfmpeg(args: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    const ffmpegBin: string =
      typeof ffmpegPath === 'string' ? ffmpegPath : (ffmpegPath as any)?.default || '';
    if (!ffmpegBin) return resolve(false);
    const proc = spawn(ffmpegBin, args, { windowsHide: true, stdio: 'ignore' });
    proc.on('error', () => resolve(false));
    proc.on('close', (code: number | null) => resolve(code === 0));
  });
}

function compressVideoWithFfmpeg(inputPath: string, outputPath: string): Promise<boolean> {
  return runFfmpeg([
    '-y',
    '-i', inputPath,
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-crf', '28',
    '-vf', "scale='min(1280,iw)':-2",
    '-c:a', 'aac',
    '-b:a', '96k',
    '-movflags', '+faststart',
    outputPath
  ]).then((ok) => ok && fs.existsSync(outputPath));
}

function compressImageWithFfmpeg(inputPath: string, outputPath: string): Promise<boolean> {
  return runFfmpeg([
    '-y',
    '-i', inputPath,
    '-c:v', 'libwebp',
    '-quality', '78',
    '-compression_level', '6',
    '-vf', "scale='min(1920,iw)':-1",
    outputPath
  ]).then((ok) => ok && fs.existsSync(outputPath));
}

function formatReadableSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function compressFileOnDisk(
  inputPath: string,
  currentFilename: string,
  mediaType: string,
  mimeType: string
): Promise<{
  storedFilename: string;
  storedSize: number;
  storedMimeType: string;
  isCompressed: boolean;
  videoOptimized: boolean;
}> {
  const originalSize = fs.statSync(inputPath).size;
  let storedFilename = currentFilename;
  let storedSize = originalSize;
  let storedMimeType = mimeType;
  let isCompressed = false;
  let videoOptimized = false;

  if (mediaType === 'video') {
    const optFilename = `${path.parse(currentFilename).name}-opt.mp4`;
    const optPath = path.join(UPLOADS_DIR, optFilename);
    const ok = await compressVideoWithFfmpeg(inputPath, optPath);
    if (ok) {
      try {
        const optStat = fs.statSync(optPath);
        if (optStat.size > 0 && optStat.size < originalSize) {
          fs.unlinkSync(inputPath);
          storedFilename = optFilename;
          storedSize = optStat.size;
          storedMimeType = 'video/mp4';
          videoOptimized = true;
        } else {
          fs.unlinkSync(optPath);
        }
      } catch {
        try { if (fs.existsSync(optPath)) fs.unlinkSync(optPath); } catch { }
      }
    } else {
      try { if (fs.existsSync(optPath)) fs.unlinkSync(optPath); } catch { }
    }
    return { storedFilename, storedSize, storedMimeType, isCompressed, videoOptimized };
  }

  if (mediaType === 'image') {
    const optFilename = `${path.parse(currentFilename).name}-opt.webp`;
    const optPath = path.join(UPLOADS_DIR, optFilename);
    const ok = await compressImageWithFfmpeg(inputPath, optPath);
    if (ok) {
      try {
        const optStat = fs.statSync(optPath);
        if (optStat.size > 0 && optStat.size < originalSize) {
          fs.unlinkSync(inputPath);
          storedFilename = optFilename;
          storedSize = optStat.size;
          storedMimeType = 'image/webp';
          isCompressed = false;
          return { storedFilename, storedSize, storedMimeType, isCompressed, videoOptimized };
        }
        fs.unlinkSync(optPath);
      } catch {
        try { if (fs.existsSync(optPath)) fs.unlinkSync(optPath); } catch { }
      }
    } else {
      try { if (fs.existsSync(optPath)) fs.unlinkSync(optPath); } catch { }
    }
  }

  if (originalSize <= 25 * 1024 * 1024) {
    // Maximum lossless Brotli (level 11) compression for PDFs & documents
    try {
      const rawBuffer = fs.readFileSync(inputPath);
      const brBuffer = zlib.brotliCompressSync(rawBuffer, {
        params: { [zlib.constants.BROTLI_PARAM_QUALITY]: zlib.constants.BROTLI_MAX_QUALITY }
      });
      if (brBuffer.length < rawBuffer.length) {
        const brFilename = `${currentFilename}.br`;
        fs.writeFileSync(path.join(UPLOADS_DIR, brFilename), brBuffer);
        fs.unlinkSync(inputPath);
        storedFilename = brFilename;
        storedSize = brBuffer.length;
        isCompressed = true;
      }
    } catch {
      // Fallback to original file if compression fails
    }
  }

  return { storedFilename, storedSize, storedMimeType, isCompressed, videoOptimized };
}

function getClassroomStorageUsedBytes(classroomId: string): number {
  const folderIds = new Set(db.studyFolders.filter(f => f.classroomId === classroomId).map(f => f.id));
  const subIds = new Set(db.studySubfolders.filter(s => folderIds.has(s.folderId)).map(s => s.id));
  return db.studyDocuments
    .filter(d => subIds.has(d.subfolderId))
    .reduce((sum, d) => sum + (Number(d.compressedSize) || Number(d.rawSizeBytes) || 0), 0);
}

function getClassroomStorageLimitBytes(classroom: any): number {
  const owner = db.users.find(u => u.id === classroom?.ownerId);
  if (owner) {
    return getEffectiveTeacherPlan(owner).storageLimitBytes;
  }
  return MAX_CLASS_STORAGE_BYTES;
}

// 1. Classrooms (Isolated per user membership)
app.get('/api/classrooms', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const activeId = getUserActiveClassroomId(authUser.id);
  const visible = getUserClassrooms(authUser.id).map(c => ({
    ...c,
    isActive: c.id === activeId,
    storageUsedBytes: getClassroomStorageUsedBytes(c.id),
    storageLimitBytes: getClassroomStorageLimitBytes(c)
  }));
  res.json({ classrooms: visible });
});

function generateUniqueClassId(): string {
  for (let attempt = 0; attempt < 25; attempt++) {
    const num = crypto.randomInt(1000000000, 10000000000);
    const candidate = String(num);
    if (!db.classrooms.some(c => String(c.code) === candidate)) {
      return candidate;
    }
  }
  return String(Date.now()).slice(-10);
}

app.post('/api/classrooms', requireTeacher, (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const { name, role, subject, teacherName } = req.body;
  if (!name?.trim()) {
    return res.status(400).json({ error: 'Classroom name is required' });
  }
  const cleanName = name.trim();
  const cleanCode = generateUniqueClassId();
  const newClassroom = {
    id: `cls-${Date.now()}`,
    ownerId: authUser.id,
    memberIds: [authUser.id],
    name: cleanName,
    shortName: cleanName.length > 18 ? `${cleanName.slice(0, 15)}...` : cleanName,
    role: role?.trim() || 'Teacher',
    code: cleanCode,
    isActive: true,
    studentCount: 0,
    subject: subject?.trim() || 'General',
    teacherName: teacherName?.trim() || authUser.name,
    avatarColor: 'bg-indigo-500'
  };
  db.classrooms.push(newClassroom);
  db.userActiveClassrooms = db.userActiveClassrooms || {};
  db.userActiveClassrooms[authUser.id] = newClassroom.id;
  saveDb();

  const visible = getUserClassrooms(authUser.id).map(c => ({
    ...c,
    isActive: c.id === newClassroom.id
  }));
  res.json({ success: true, classroom: newClassroom, classrooms: visible });
});

app.post('/api/classrooms/select', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const { classroomId } = req.body;
  if (!canAccessClassroom(authUser.id, classroomId)) {
    return res.status(403).json({ error: 'You are not enrolled in this classroom' });
  }
  db.userActiveClassrooms = db.userActiveClassrooms || {};
  db.userActiveClassrooms[authUser.id] = classroomId;
  saveDb();

  const visible = getUserClassrooms(authUser.id).map(c => ({
    ...c,
    isActive: c.id === classroomId
  }));
  const activeClassroom = visible.find(c => c.isActive) || null;
  res.json({ success: true, activeClassroom, classrooms: visible });
});

app.post('/api/classrooms/join', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const { code } = req.body;
  if (!code?.trim()) {
    return res.status(400).json({ error: 'Classroom code is required' });
  }
  const cleanCode = code.trim().toUpperCase();
  const existing = db.classrooms.find(c => c.code.toUpperCase() === cleanCode);
  if (!existing) {
    return res.status(404).json({ error: 'Classroom code not found. Ask your teacher for a valid code.' });
  }

  existing.memberIds = Array.isArray(existing.memberIds) ? existing.memberIds : [];
  if (!existing.memberIds.includes(authUser.id)) {
    existing.memberIds.push(authUser.id);
    if (authUser.role !== 'Teacher') {
      existing.studentCount = (existing.studentCount || 0) + 1;
    }
  }
  db.userActiveClassrooms = db.userActiveClassrooms || {};
  db.userActiveClassrooms[authUser.id] = existing.id;
  saveDb();

  return res.json({
    success: true,
    message: `Joined ${existing.name}`,
    classroom: { ...existing, isActive: true }
  });
});

// 2. Feedback / App Rating (Redis-cached)
app.get('/api/feedback', async (_req: Request, res: Response) => {
  const cached = await cacheManager.getJson<{ feedback: any[] }>('feedback:list');
  if (cached) return res.json(cached);
  const payload = { feedback: db.feedback };
  await cacheManager.setJson('feedback:list', payload, 120);
  res.json(payload);
});

app.post('/api/feedback', async (req: Request, res: Response) => {
  const { stars, comment } = req.body;
  const clampedStars = Math.min(5, Math.max(1, Math.round(Number(stars) || 5)));
  const newRating = {
    id: `fb-${Date.now()}`,
    stars: clampedStars,
    comment: String(comment || '').trim().slice(0, 1000),
    createdAt: new Date().toISOString().split('T')[0]
  };
  db.feedback.unshift(newRating);
  saveDb();
  await cacheManager.del('feedback:list');
  res.json({ success: true, message: 'Thank you for your rating!', rating: newRating });
});

// 3. Study Materials (Folders) - scoped to active/joined classroom (Redis-cached)
app.get('/api/study-materials', async (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const activeId = getUserActiveClassroomId(authUser.id);
  if (!activeId) {
    return res.json({ totalFolders: 0, folders: [] });
  }
  const cacheKey = `cls:${activeId}:folders`;
  const cached = await cacheManager.getJson<{ totalFolders: number; folders: any[] }>(cacheKey);
  if (cached) return res.json(cached);

  const folders = db.studyFolders.filter(f => f.classroomId === activeId);
  const payload = { totalFolders: folders.length, folders };
  await cacheManager.setJson(cacheKey, payload, 60);
  res.json(payload);
});

app.post('/api/study-materials', requireTeacherFeature('study-material'), (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const { name, category, classroomId } = req.body;
  if (!name?.trim()) {
    return res.status(400).json({ error: 'Folder name is required' });
  }
  const targetClsId = classroomId && canAccessClassroom(authUser.id, classroomId)
    ? classroomId
    : getUserActiveClassroomId(authUser.id);
  if (!targetClsId) {
    return res.status(400).json({ error: 'Create a classroom first before adding study folders' });
  }
  const newFolder = {
    id: `f-${Date.now()}`,
    classroomId: targetClsId,
    name: name.trim(),
    date: formatToday(),
    fileCount: 0,
    subfolderCount: 0,
    hasChildren: true,
    category: category?.trim() || 'General'
  };
  db.studyFolders.unshift(newFolder);
  saveDb();
  void cacheManager.del(`cls:${targetClsId}:folders`);
  res.json({ success: true, folder: newFolder });
});

app.patch('/api/study-materials/:folderId', requireTeacherFeature('study-material'), (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const { folderId } = req.params;
  const folder = db.studyFolders.find(f => f.id === folderId);
  if (!folder || !canAccessClassroom(authUser.id, folder.classroomId)) {
    return res.status(404).json({ error: 'Folder not found' });
  }
  const { name, category } = req.body;
  if (typeof name === 'string' && name.trim()) {
    folder.name = name.trim();
  }
  if (typeof category === 'string') {
    folder.category = category.trim() || 'General';
  }
  saveDb();
  void cacheManager.del(`cls:${folder.classroomId}:folders`);
  res.json({ success: true, folder });
});

app.delete('/api/study-materials/:folderId', requireTeacherFeature('study-material'), (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const { folderId } = req.params;
  const folderIdx = db.studyFolders.findIndex(f => f.id === folderId);
  if (folderIdx === -1 || !canAccessClassroom(authUser.id, db.studyFolders[folderIdx].classroomId)) {
    return res.status(404).json({ error: 'Folder not found' });
  }
  const subIds = db.studySubfolders.filter(s => s.folderId === folderId).map(s => s.id);
  const docsToRemove = db.studyDocuments.filter(d => subIds.includes(d.subfolderId));
  docsToRemove.forEach((doc) => {
    delete db.notebookDocuments[doc.id];
    if (doc.fileId) {
      const fPath = path.join(UPLOADS_DIR, path.basename(doc.fileId));
      if (fs.existsSync(fPath)) {
        try { fs.unlinkSync(fPath); } catch { }
      }
    }
  });
  db.studyDocuments = db.studyDocuments.filter(d => !subIds.includes(d.subfolderId));
  db.studySubfolders = db.studySubfolders.filter(s => s.folderId !== folderId);
  db.studyFolders.splice(folderIdx, 1);
  saveDb();
  void cacheManager.invalidatePrefix('cls:');
  res.json({ success: true });
});

// 3b. High-Power Storage Optimizer: Batch-compress existing classroom files
app.post('/api/study-materials/optimize-storage', requireTeacherFeature('study-material'), async (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const activeId = getUserActiveClassroomId(authUser.id);
  if (!activeId) {
    return res.status(400).json({ error: 'No active classroom selected' });
  }

  const folderIds = new Set(db.studyFolders.filter(f => f.classroomId === activeId).map(f => f.id));
  const subIds = new Set(db.studySubfolders.filter(s => folderIds.has(s.folderId)).map(s => s.id));
  const targetDocs = db.studyDocuments.filter(
    d => subIds.has(d.subfolderId) && d.fileId && !d.compressed && !d.videoOptimized
  );

  let optimizedCount = 0;
  let bytesSaved = 0;

  for (const doc of targetDocs) {
    const filePath = path.join(UPLOADS_DIR, path.basename(doc.fileId));
    if (!fs.existsSync(filePath)) continue;
    const beforeSize = fs.statSync(filePath).size;
    const result = await compressFileOnDisk(
      filePath,
      path.basename(doc.fileId),
      doc.mediaType || 'pdf',
      doc.mimeType || 'application/octet-stream'
    );
    if (result.storedSize < beforeSize) {
      doc.fileId = result.storedFilename;
      doc.compressed = result.isCompressed;
      doc.videoOptimized = result.videoOptimized;
      doc.compressedSize = result.storedSize;
      doc.rawSizeBytes = doc.rawSizeBytes || beforeSize;
      doc.mimeType = result.storedMimeType;
      doc.size = formatReadableSize(result.storedSize);
      optimizedCount++;
      bytesSaved += beforeSize - result.storedSize;
    }
  }

  if (optimizedCount > 0) {
    saveDb();
    void cacheManager.del(`cls:${activeId}:folders`);
  }

  const usedBytes = getClassroomStorageUsedBytes(activeId);
  const limitBytes = getClassroomStorageLimitBytes(db.classrooms.find(c => c.id === activeId));
  res.json({
    success: true,
    optimizedCount,
    bytesSaved,
    usedBytes,
    limitBytes
  });
});

// 4. Subfolders / Topics
app.get('/api/study-materials/:folderId/subfolders', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const { folderId } = req.params;
  const folder = db.studyFolders.find(f => f.id === folderId);
  if (!folder || !canAccessClassroom(authUser.id, folder.classroomId)) {
    return res.status(403).json({ error: 'You do not have access to this folder' });
  }
  const subfolders = db.studySubfolders.filter(s => s.folderId === folderId);
  res.json({ folder, subfolders });
});

app.post('/api/study-materials/:folderId/subfolders', requireTeacher, (req: Request, res: Response) => {
  const { folderId } = req.params;
  const { name, type } = req.body;
  if (!name?.trim()) {
    return res.status(400).json({ error: 'Subfolder name is required' });
  }
  const newSub = {
    id: `sub-${Date.now()}`,
    folderId,
    name: name.trim(),
    type: type === 'file' ? 'file' : 'folder',
    date: formatToday(),
    itemCount: 0
  };
  db.studySubfolders.unshift(newSub);
  const parent = db.studyFolders.find(f => f.id === folderId);
  if (parent) {
    parent.subfolderCount = (parent.subfolderCount || 0) + 1;
  }
  saveDb();
  res.json({ success: true, subfolder: newSub });
});

app.patch('/api/study-materials/subfolders/:subfolderId', requireTeacher, (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const { subfolderId } = req.params;
  const sub = db.studySubfolders.find(s => s.id === subfolderId);
  const parent = sub ? db.studyFolders.find(f => f.id === sub.folderId) : null;
  if (!sub || !parent || !canAccessClassroom(authUser.id, parent.classroomId)) {
    return res.status(404).json({ error: 'Subfolder not found' });
  }
  const { name } = req.body;
  if (typeof name === 'string' && name.trim()) {
    sub.name = name.trim();
  }
  saveDb();
  res.json({ success: true, subfolder: sub });
});

app.delete('/api/study-materials/subfolders/:subfolderId', requireTeacher, (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const { subfolderId } = req.params;
  const subIdx = db.studySubfolders.findIndex(s => s.id === subfolderId);
  const sub = subIdx !== -1 ? db.studySubfolders[subIdx] : null;
  const parent = sub ? db.studyFolders.find(f => f.id === sub.folderId) : null;
  if (!sub || !parent || !canAccessClassroom(authUser.id, parent.classroomId)) {
    return res.status(404).json({ error: 'Subfolder not found' });
  }
  const docsToRemove = db.studyDocuments.filter(d => d.subfolderId === subfolderId);
  docsToRemove.forEach((doc) => {
    delete db.notebookDocuments[doc.id];
    if (doc.fileId) {
      const fPath = path.join(UPLOADS_DIR, path.basename(doc.fileId));
      if (fs.existsSync(fPath)) {
        try { fs.unlinkSync(fPath); } catch { }
      }
    }
  });
  db.studyDocuments = db.studyDocuments.filter(d => d.subfolderId !== subfolderId);
  db.studySubfolders.splice(subIdx, 1);
  parent.subfolderCount = Math.max(0, (parent.subfolderCount || 1) - 1);
  parent.fileCount = Math.max(0, (parent.fileCount || 0) - docsToRemove.length);
  saveDb();
  res.json({ success: true });
});

// 5. Document List
app.get('/api/study-materials/subfolder/:subfolderId/documents', (req: Request, res: Response) => {
  const { subfolderId } = req.params;
  const subfolder = db.studySubfolders.find(s => s.id === subfolderId);
  const docs = db.studyDocuments.filter(d => d.subfolderId === subfolderId);
  res.json({ subfolder, documents: docs });
});

app.post('/api/study-materials/subfolder/:subfolderId/documents', requireTeacher, (req: Request, res: Response) => {
  const { subfolderId } = req.params;
  const { title, subtitle, author, sectionTitle, intro, points, allowDownload } = req.body;
  if (!title?.trim()) {
    return res.status(400).json({ error: 'Document title is required' });
  }
  const authUser = (req as any).user as StoredUser;
  const canGrantDownload = getEffectiveTeacherPlan(authUser).enabledFeatures.includes('downloads');
  const docId = `doc-${Date.now()}`;
  const newDoc = {
    id: docId,
    subfolderId,
    title: title.trim(),
    type: 'Smart Note',
    mediaType: 'notebook',
    date: formatToday(),
    pageCount: 1,
    size: 'Note',
    author: author?.trim() || db.profile?.name || 'Educare Author',
    isBookmarked: false,
    allowDownload: Boolean(allowDownload && canGrantDownload)
  };
  db.studyDocuments.unshift(newDoc);

  const sub = db.studySubfolders.find(s => s.id === subfolderId);
  if (sub) {
    sub.itemCount = (sub.itemCount || 0) + 1;
    const parent = db.studyFolders.find(f => f.id === sub.folderId);
    if (parent) {
      parent.fileCount = (parent.fileCount || 0) + 1;
    }
  }

  const parsedPoints = Array.isArray(points)
    ? points
    : String(points || '')
      .split('\n')
      .map((line: string) => line.trim())
      .filter(Boolean);

  db.notebookDocuments[docId] = {
    id: docId,
    title: title.trim(),
    subtitle: subtitle?.trim() || 'Study Note',
    tagline: sub?.name || 'Study Material',
    pageNumber: 1,
    totalPages: 1,
    footerNote: 'Made with Educare · 1/1',
    sections: [
      {
        id: `sec-${Date.now()}`,
        sectionNumber: 1,
        title: sectionTitle?.trim() || '1. Key Notes',
        intro: intro?.trim() || '',
        items: parsedPoints.map((text: string, idx: number) => ({
          id: `item-${Date.now()}-${idx}`,
          text
        }))
      }
    ]
  };

  saveDb();
  res.json({ success: true, document: newDoc });
});

// 5b. Upload PDF, Video, or Image Note (Max 10MB)
app.post('/api/study-materials/subfolder/:subfolderId/upload', requireTeacher, (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const subfolderId = String(req.params.subfolderId);
  const sub = db.studySubfolders.find(s => s.id === subfolderId);
  const parent = sub ? db.studyFolders.find(f => f.id === sub.folderId) : null;
  if (!sub || !parent || !canAccessClassroom(authUser.id, parent.classroomId)) {
    return res.status(403).json({ error: 'You do not have access to this folder' });
  }

  noteUpload.single('file')(req, res, async (err: any) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ error: 'File size exceeds the 10 GB maximum limit.' });
      }
      return res.status(400).json({ error: err.message || 'File upload failed.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Please select a PDF, Video, or Image file to upload.' });
    }
    const resolvedMime = resolveUploadMime(req.file);
    const meta = ALLOWED_MIME_TYPES[resolvedMime];
    if (!meta) {
      try { fs.unlinkSync(req.file.path); } catch { /* ignore */ }
      return res.status(400).json({ error: 'Unsupported file format.' });
    }

    if (meta.mediaType !== 'video' && req.file.size > MAX_DOC_IMAGE_SIZE_BYTES) {
      try { fs.unlinkSync(req.file.path); } catch { /* ignore */ }
      return res.status(413).json({
        error: 'PDF and Image files are limited to 10 MB max. Video files support up to 10 GB.'
      });
    }

    const usedBytes = getClassroomStorageUsedBytes(parent.classroomId);
    const classLimitBytes = getClassroomStorageLimitBytes(
      db.classrooms.find(c => c.id === parent.classroomId)
    );
    if (usedBytes + req.file.size > classLimitBytes) {
      try { fs.unlinkSync(req.file.path); } catch { /* ignore */ }
      const limitGB = (classLimitBytes / (1024 * 1024 * 1024)).toFixed(1).replace(/\.0$/, '');
      return res.status(413).json({
        error: `Classroom storage quota (${limitGB} GB max per class) has been reached.`
      });
    }

    const title = String(req.body?.title || req.file.originalname).trim().slice(0, 160);
    const originalSize = req.file.size;
    const {
      storedFilename,
      storedSize,
      storedMimeType,
      isCompressed,
      videoOptimized
    } = await compressFileOnDisk(req.file.path, req.file.filename, meta.mediaType, resolvedMime);

    const sizeMB = formatReadableSize(storedSize);

    const canGrantDownload = getEffectiveTeacherPlan(authUser).enabledFeatures.includes('downloads');
    const requestedDownload = req.body?.allowDownload === 'true' || req.body?.allowDownload === true;

    const docId = `doc-${Date.now()}`;
    const newDoc = {
      id: docId,
      subfolderId,
      title,
      type: meta.label,
      mediaType: meta.mediaType,
      fileId: storedFilename,
      compressed: isCompressed,
      videoOptimized,
      compressedSize: storedSize,
      rawSizeBytes: originalSize,
      mimeType: storedMimeType,
      date: formatToday(),
      pageCount: 1,
      size: sizeMB,
      author: authUser.name,
      isBookmarked: false,
      allowDownload: Boolean(requestedDownload && canGrantDownload)
    };

    db.studyDocuments.unshift(newDoc);
    sub.itemCount = (sub.itemCount || 0) + 1;
    parent.fileCount = (parent.fileCount || 0) + 1;
    saveDb();

    res.json({ success: true, document: newDoc });
  });
});

// 5c. Serve Uploaded Note File (Authenticated, Classroom-Scoped & Brotli-Aware)
app.get('/api/uploads/:fileId', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const fileId = path.basename(String(req.params.fileId));
  const doc = db.studyDocuments.find(d => d.fileId === fileId);
  if (!doc) {
    return res.status(404).json({ error: 'File not found' });
  }
  const sub = db.studySubfolders.find(s => s.id === doc.subfolderId);
  const parent = sub ? db.studyFolders.find(f => f.id === sub.folderId) : null;
  if (authUser.role !== 'Owner' && (!parent || !canAccessClassroom(authUser.id, parent.classroomId))) {
    return res.status(403).json({ error: 'You do not have access to this file' });
  }

  if (req.query.download === '1' && authUser.role === 'Student' && !doc.allowDownload) {
    return res.status(403).json({ error: 'Downloads are disabled for this note.' });
  }

  const fullPath = path.join(UPLOADS_DIR, fileId);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'File missing on disk' });
  }

  res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', 'inline');

  if (doc.compressed) {
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    res.setHeader('Vary', 'Accept-Encoding');
    if (acceptEncoding.includes('br')) {
      res.setHeader('Content-Encoding', 'br');
      return fs.createReadStream(fullPath).pipe(res);
    }
    return fs.createReadStream(fullPath).pipe(zlib.createBrotliDecompress()).pipe(res);
  }

  res.sendFile(fullPath);
});

// 6. Detailed Notebook Document
app.get('/api/documents/:documentId', (req: Request, res: Response) => {
  const documentId = String(req.params.documentId);
  const content = db.notebookDocuments[documentId] || null;
  if (!content) {
    return res.status(404).json({ error: 'Document not found' });
  }
  res.json({ document: content });
});

app.post('/api/documents/:documentId/bookmark', (req: Request, res: Response) => {
  const documentId = String(req.params.documentId);
  const doc = db.studyDocuments.find(d => d.id === documentId);
  if (!doc) {
    return res.status(404).json({ error: 'Document not found' });
  }
  doc.isBookmarked = !doc.isBookmarked;
  saveDb();
  res.json({ success: true, isBookmarked: doc.isBookmarked });
});

app.post('/api/documents/:documentId/download-permission', requireTeacherFeature('downloads'), (req: Request, res: Response) => {
  const documentId = String(req.params.documentId);
  const doc = db.studyDocuments.find(d => d.id === documentId);
  if (!doc) {
    return res.status(404).json({ error: 'Document not found' });
  }
  doc.allowDownload = Boolean(req.body?.allowDownload);
  saveDb();
  res.json({ success: true, allowDownload: doc.allowDownload });
});

app.patch('/api/documents/:documentId', requireTeacher, (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const documentId = String(req.params.documentId);
  const doc = db.studyDocuments.find(d => d.id === documentId);
  if (!doc) {
    return res.status(404).json({ error: 'Document not found' });
  }
  const sub = db.studySubfolders.find(s => s.id === doc.subfolderId);
  const parent = sub ? db.studyFolders.find(f => f.id === sub.folderId) : null;
  if (!parent || !canAccessClassroom(authUser.id, parent.classroomId)) {
    return res.status(403).json({ error: 'Access denied' });
  }

  const { title, subtitle, sectionTitle, intro, points, allowDownload } = req.body;
  if (typeof title === 'string' && title.trim()) {
    doc.title = title.trim();
  }
  if (typeof allowDownload === 'boolean') {
    const canGrantDownload = getEffectiveTeacherPlan(authUser).enabledFeatures.includes('downloads');
    if (canGrantDownload) {
      doc.allowDownload = allowDownload;
    }
  }

  if (doc.mediaType === 'notebook' && db.notebookDocuments[documentId]) {
    const nb = db.notebookDocuments[documentId];
    if (typeof title === 'string' && title.trim()) nb.title = title.trim();
    if (typeof subtitle === 'string') nb.subtitle = subtitle.trim() || 'Study Note';
    const sec = nb.sections?.[0] || { id: `sec-${Date.now()}`, sectionNumber: 1, title: '1. Key Notes', intro: '', items: [] };
    if (typeof sectionTitle === 'string') sec.title = sectionTitle.trim() || '1. Key Notes';
    if (typeof intro === 'string') sec.intro = intro.trim();
    if (points !== undefined) {
      const parsedPoints = Array.isArray(points)
        ? points
        : String(points || '')
          .split('\n')
          .map((line: string) => line.trim())
          .filter(Boolean);
      sec.items = parsedPoints.map((text: string, idx: number) => ({
        id: `item-${Date.now()}-${idx}`,
        text
      }));
    }
    nb.sections = [sec, ...(nb.sections?.slice(1) || [])];
  }

  saveDb();
  res.json({ success: true, document: doc, content: db.notebookDocuments[documentId] || null });
});

app.delete('/api/documents/:documentId', requireTeacher, (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const documentId = String(req.params.documentId);
  const docIdx = db.studyDocuments.findIndex(d => d.id === documentId);
  if (docIdx === -1) {
    return res.status(404).json({ error: 'Document not found' });
  }
  const doc = db.studyDocuments[docIdx];
  const sub = db.studySubfolders.find(s => s.id === doc.subfolderId);
  const parent = sub ? db.studyFolders.find(f => f.id === sub.folderId) : null;
  if (!parent || !canAccessClassroom(authUser.id, parent.classroomId)) {
    return res.status(403).json({ error: 'Access denied' });
  }

  delete db.notebookDocuments[documentId];
  if (doc.fileId) {
    const fPath = path.join(UPLOADS_DIR, path.basename(doc.fileId));
    if (fs.existsSync(fPath)) {
      try { fs.unlinkSync(fPath); } catch { }
    }
  }
  db.studyDocuments.splice(docIdx, 1);
  if (sub) sub.itemCount = Math.max(0, (sub.itemCount || 1) - 1);
  if (parent) parent.fileCount = Math.max(0, (parent.fileCount || 1) - 1);
  saveDb();
  res.json({ success: true });
});

function parseDurationMinutes(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.min(24 * 60, Math.round(value));
  }
  const str = String(value || '').trim();
  const match = str.match(/(\d+(?:\.\d+)?)/);
  if (!match) return 60;
  const num = parseFloat(match[1]);
  if (!Number.isFinite(num) || num <= 0) return 60;
  if (/hour|hr/i.test(str)) return Math.min(24 * 60, Math.round(num * 60));
  return Math.min(24 * 60, Math.round(num));
}

function endLiveClass(liveCls: any, by: string, reason?: string, autoEnded = false): boolean {
  if (!liveCls || liveCls.status === 'completed') return false;
  liveCls.status = 'completed';
  liveCls.viewerCount = 0;
  liveCls.endedAt = Date.now();
  liveCls.autoEnded = autoEnded;
  const room = liveRooms.get(liveCls.id);
  if (room) {
    room.isBroadcasting = false;
    room.hostPeerId = null;
    broadcastRoom(room, 'class-ended', {
      by,
      reason: reason || (autoEnded ? 'Time is over. This live class has ended automatically.' : 'The teacher has ended this live session.'),
      autoEnded
    });
  }
  saveDb();
  return true;
}

function sweepExpiredLiveClasses(): boolean {
  const now = Date.now();
  let changed = false;
  for (const liveCls of db.liveClasses) {
    if (liveCls.status !== 'completed' && typeof liveCls.endsAt === 'number' && Number.isFinite(liveCls.endsAt) && now >= liveCls.endsAt) {
      if (endLiveClass(liveCls, 'System', 'Time is over. This live class has ended automatically.', true)) {
        changed = true;
      }
    }
  }
  return changed;
}

// 7. Live Classes - scoped to active classroom
app.get('/api/live-classes', (req: Request, res: Response) => {
  sweepExpiredLiveClasses();
  const authUser = (req as any).user as StoredUser;
  const activeId = getUserActiveClassroomId(authUser.id);
  const liveClasses = activeId
    ? db.liveClasses.filter(l => l.classroomId === activeId)
    : [];
  res.json({ liveClasses });
});

app.post('/api/live-classes', requireTeacherFeature('live-class'), (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const activeId = getUserActiveClassroomId(authUser.id);
  if (!activeId) {
    return res.status(400).json({ error: 'Create a classroom first' });
  }
  const { title, teacher, subject, time, duration, status, scheduledStartAt, durationMinutes } = req.body;
  if (!title?.trim()) {
    return res.status(400).json({ error: 'Class title is required' });
  }
  const mins = parseDurationMinutes(durationMinutes ?? duration);
  const now = Date.now();
  const parsedStart = typeof scheduledStartAt === 'number' && Number.isFinite(scheduledStartAt) ? scheduledStartAt : now;
  const startMs = parsedStart > now - 12 * 60 * 60 * 1000 ? parsedStart : now;
  const endsAt = startMs + mins * 60_000;
  const newLive = {
    id: `live-${Date.now()}`,
    classroomId: activeId,
    title: title.trim(),
    teacher: teacher?.trim() || authUser.name,
    subject: subject?.trim() || 'General',
    time: time?.trim() || 'Scheduled',
    duration: duration?.trim() || `${mins} mins`,
    scheduledStartAt: startMs,
    durationMinutes: mins,
    endsAt,
    autoEnded: false,
    status: status || 'live',
    viewerCount: 0
  };
  db.liveClasses.unshift(newLive);
  const liveNotif = {
    id: `ntf-live-${Date.now()}`,
    title: 'New Live Class Scheduled',
    message: `${authUser.name} scheduled "${newLive.title}" (${newLive.time} · ${newLive.duration}).`,
    senderName: authUser.name,
    senderRole: 'Teacher',
    scope: 'classroom',
    classroomId: activeId,
    createdAt: new Date().toISOString()
  };
  db.notifications = db.notifications || [];
  db.notifications.unshift(liveNotif);
  pushNotificationToUsers(liveNotif);
  saveDb();
  res.json({ success: true, liveClass: newLive });
});

// 7b. Real-Time Live Class Streaming Signaling & Room Sync (SSE + WebRTC)
interface LiveRoomClient {
  peerId: string;
  userId: string;
  name: string;
  role: string;
  res: Response;
}
interface LivePresentation {
  kind: 'pdf' | 'image' | 'doc';
  title: string;
  fileUrl?: string;
  textContent?: string;
}
interface LiveStroke {
  id?: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  size: number;
  isEraser?: boolean;
}
interface LiveRoomState {
  clients: Map<string, LiveRoomClient>;
  hostPeerId: string | null;
  isBroadcasting: boolean;
  stageMode: 'stream' | 'whiteboard' | 'screen';
  chatMuted: boolean;
  studentsMuted: boolean;
  comments: { id: string; user: string; role: 'Teacher' | 'Student'; text: string; time: string }[];
  raisedHands: { id: string; peerId: string; name: string; allowed: boolean }[];
  activePoll: { id: string; question: string; votes: Record<string, number>; voters: Record<string, string> } | null;
  presentation: LivePresentation | null;
  strokes: LiveStroke[];
}

const liveRooms = new Map<string, LiveRoomState>();

// Automatically end live classes once their scheduled duration expires
setInterval(() => {
  sweepExpiredLiveClasses();
}, 10_000);

function getOrCreateLiveRoom(liveId: string): LiveRoomState {
  let room = liveRooms.get(liveId);
  if (!room) {
    room = {
      clients: new Map(),
      hostPeerId: null,
      isBroadcasting: true,
      stageMode: 'stream',
      chatMuted: false,
      studentsMuted: true,
      comments: [],
      raisedHands: [],
      activePoll: null,
      presentation: null,
      strokes: []
    };
    liveRooms.set(liveId, room);
  }
  return room;
}

function sendSseEvent(res: Response, event: string, data: unknown) {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // client disconnected
  }
}

function broadcastRoom(room: LiveRoomState, event: string, data: unknown, excludePeerId?: string) {
  for (const client of room.clients.values()) {
    if (excludePeerId && client.peerId === excludePeerId) continue;
    sendSseEvent(client.res, event, data);
  }
}

app.get('/api/live-classes/:liveId/events', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const liveId = String(req.params.liveId);
  const liveCls = db.liveClasses.find(l => l.id === liveId);
  if (!liveCls || (authUser.role !== 'Owner' && !canAccessClassroom(authUser.id, liveCls.classroomId))) {
    return res.status(403).json({ error: 'Access denied to live class' });
  }

  const peerId = String(req.query.peerId || `${authUser.id}-${Date.now()}`);
  const room = getOrCreateLiveRoom(liveId);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  room.clients.set(peerId, {
    peerId,
    userId: authUser.id,
    name: authUser.name,
    role: authUser.role,
    res
  });

  if (authUser.role === 'Teacher') {
    room.hostPeerId = peerId;
  }

  const viewerCount = Array.from(room.clients.values()).filter(c => c.role !== 'Teacher').length;
  liveCls.viewerCount = viewerCount;

  sweepExpiredLiveClasses();

  sendSseEvent(res, 'room-state', {
    peerId,
    hostPeerId: room.hostPeerId,
    isBroadcasting: room.isBroadcasting,
    stageMode: room.stageMode,
    chatMuted: room.chatMuted,
    studentsMuted: room.studentsMuted,
    comments: room.comments,
    raisedHands: room.raisedHands,
    activePoll: room.activePoll,
    presentation: room.presentation,
    strokes: room.strokes,
    viewerCount,
    endsAt: liveCls.endsAt || null,
    status: liveCls.status
  });

  if (authUser.role === 'Teacher') {
    broadcastRoom(room, 'host-ready', { hostPeerId: peerId, viewerCount }, peerId);
    // Notify the newly joined Teacher about every Student already waiting in the room
    for (const existing of room.clients.values()) {
      if (existing.peerId !== peerId && existing.role !== 'Teacher') {
        sendSseEvent(res, 'peer-join', { peerId: existing.peerId, name: existing.name, viewerCount });
      }
    }
  } else {
    broadcastRoom(room, 'peer-join', { peerId, name: authUser.name, viewerCount }, peerId);
  }

  if (liveCls.status === 'completed') {
    sendSseEvent(res, 'class-ended', {
      by: liveCls.autoEnded ? 'System' : liveCls.teacher,
      reason: liveCls.autoEnded
        ? 'Time is over. This live class has ended automatically.'
        : 'The teacher has ended this live session.',
      autoEnded: Boolean(liveCls.autoEnded)
    });
  }

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    room.clients.delete(peerId);
    if (room.hostPeerId === peerId) {
      room.hostPeerId = null;
    }
    const prevHandCount = room.raisedHands.length;
    room.raisedHands = room.raisedHands.filter(h => h.peerId !== peerId);
    if (room.raisedHands.length !== prevHandCount) {
      broadcastRoom(room, 'hands-updated', { raisedHands: room.raisedHands });
    }
    const updatedCount = Array.from(room.clients.values()).filter(c => c.role !== 'Teacher').length;
    liveCls.viewerCount = updatedCount;
    broadcastRoom(room, 'peer-leave', { peerId, viewerCount: updatedCount });
  });
});

app.post('/api/live-classes/:liveId/signal', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const liveId = String(req.params.liveId);
  const liveCls = db.liveClasses.find(l => l.id === liveId);
  if (!liveCls || (authUser.role !== 'Owner' && !canAccessClassroom(authUser.id, liveCls.classroomId))) {
    return res.status(403).json({ error: 'Access denied' });
  }

  const room = getOrCreateLiveRoom(liveId);
  const { type, peerId, targetPeerId, payload } = req.body || {};
  const senderRole = authUser.role === 'Teacher' ? 'Teacher' : 'Student';

  if (type === 'webrtc-offer' || type === 'webrtc-answer' || type === 'webrtc-ice') {
    if (targetPeerId) {
      const target = room.clients.get(String(targetPeerId));
      if (target) {
        sendSseEvent(target.res, type, { fromPeerId: peerId, payload });
      }
    }
    return res.json({ success: true });
  }

  if (type === 'chat-message') {
    if (senderRole !== 'Teacher' && room.chatMuted) {
      return res.status(403).json({ error: 'Chat is muted by host' });
    }
    const text = String(payload?.text || '').trim().slice(0, 500);
    if (!text) return res.status(400).json({ error: 'Empty message' });
    const msg = {
      id: `lmsg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user: authUser.name,
      role: senderRole as 'Teacher' | 'Student',
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    room.comments.push(msg);
    if (room.comments.length > 100) room.comments.shift();
    broadcastRoom(room, 'chat-message', msg);
    return res.json({ success: true, message: msg });
  }

  if (type === 'raise-hand') {
    const raised = Boolean(payload?.raised);
    if (raised) {
      if (!room.raisedHands.some(h => h.peerId === peerId)) {
        room.raisedHands.push({ id: `hand-${Date.now()}`, peerId: String(peerId), name: authUser.name, allowed: false });
      }
    } else {
      room.raisedHands = room.raisedHands.filter(h => h.peerId !== peerId);
    }
    broadcastRoom(room, 'hands-updated', { raisedHands: room.raisedHands });
    return res.json({ success: true });
  }

  if (type === 'poll-vote' && room.activePoll) {
    const option = String(payload?.option || '').toUpperCase();
    if (['A', 'B', 'C', 'D'].includes(option)) {
      const prevVote = room.activePoll.voters[authUser.id];
      if (prevVote && room.activePoll.votes[prevVote] > 0) {
        room.activePoll.votes[prevVote]--;
      }
      room.activePoll.voters[authUser.id] = option;
      room.activePoll.votes[option] = (room.activePoll.votes[option] || 0) + 1;
      broadcastRoom(room, 'poll-updated', { activePoll: room.activePoll });
    }
    return res.json({ success: true });
  }

  // Teacher-only broadcast controls
  if (senderRole !== 'Teacher') {
    return res.status(403).json({ error: 'Host permission required' });
  }

  if (type === 'hand-decision') {
    const handPeerId = String(payload?.peerId || '');
    const action = payload?.action;
    if (action === 'dismiss') {
      room.raisedHands = room.raisedHands.filter(h => h.peerId !== handPeerId);
    } else if (action === 'toggle-allow') {
      room.raisedHands = room.raisedHands.map(h =>
        h.peerId === handPeerId ? { ...h, allowed: !h.allowed } : h
      );
    }
    broadcastRoom(room, 'hands-updated', { raisedHands: room.raisedHands });
    return res.json({ success: true });
  }

  if (type === 'poll-create') {
    const question = String(payload?.question || '').trim().slice(0, 200);
    if (!question) return res.status(400).json({ error: 'Poll question required' });
    room.activePoll = {
      id: `poll-${Date.now()}`,
      question,
      votes: { A: 0, B: 0, C: 0, D: 0 },
      voters: {}
    };
    broadcastRoom(room, 'poll-updated', { activePoll: room.activePoll });
    return res.json({ success: true });
  }

  if (type === 'poll-close') {
    room.activePoll = null;
    broadcastRoom(room, 'poll-updated', { activePoll: null });
    return res.json({ success: true });
  }

  if (type === 'host-state') {
    if (typeof payload?.isBroadcasting === 'boolean') room.isBroadcasting = payload.isBroadcasting;
    if (payload?.stageMode === 'stream' || payload?.stageMode === 'whiteboard' || payload?.stageMode === 'screen') {
      room.stageMode = payload.stageMode;
    }
    if (typeof payload?.chatMuted === 'boolean') room.chatMuted = payload.chatMuted;
    if (typeof payload?.studentsMuted === 'boolean') room.studentsMuted = payload.studentsMuted;
    broadcastRoom(room, 'state-updated', {
      isBroadcasting: room.isBroadcasting,
      stageMode: room.stageMode,
      chatMuted: room.chatMuted,
      studentsMuted: room.studentsMuted
    });
    return res.json({ success: true });
  }

  if (type === 'whiteboard-draw') {
    const stroke: LiveStroke = {
      id: payload?.id,
      x1: Number(payload?.x1) || 0,
      y1: Number(payload?.y1) || 0,
      x2: Number(payload?.x2) || 0,
      y2: Number(payload?.y2) || 0,
      color: String(payload?.color || '#7c3aed'),
      size: Math.max(1, Math.min(40, Number(payload?.size) || 3)),
      isEraser: Boolean(payload?.isEraser)
    };
    room.strokes.push(stroke);
    if (room.strokes.length > 5000) room.strokes.shift();
    broadcastRoom(room, 'whiteboard-draw', stroke, peerId);
    return res.json({ success: true });
  }

  if (type === 'whiteboard-clear') {
    room.strokes = [];
    broadcastRoom(room, 'whiteboard-clear', {}, peerId);
    return res.json({ success: true });
  }

  if (type === 'whiteboard-undo') {
    const strokeId = payload?.id;
    if (strokeId) {
      room.strokes = room.strokes.filter(s => s.id !== strokeId);
    } else if (room.strokes.length > 0) {
      room.strokes.pop();
    }
    broadcastRoom(room, 'whiteboard-sync', { strokes: room.strokes });
    return res.json({ success: true });
  }

  if (type === 'presentation-update') {
    room.presentation = payload?.presentation || null;
    if (room.presentation) {
      room.stageMode = 'whiteboard';
    }
    broadcastRoom(room, 'presentation-updated', {
      presentation: room.presentation,
      stageMode: room.stageMode
    });
    return res.json({ success: true });
  }

  if (type === 'end-class') {
    endLiveClass(liveCls, authUser.name, 'The teacher has ended this live session.', false);
    return res.json({ success: true, status: 'completed' });
  }

  res.json({ success: true });
});

const presentationUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }
});

function extractReadableTextFromDocBuffer(buf: Buffer, ext: string): string {
  if (ext === '.txt' || ext === '.md' || ext === '.csv') {
    return buf.toString('utf-8').slice(0, 20000);
  }
  const raw = buf.toString('utf-8');
  const xmlText = raw
    .replace(/<w:p[^>]*>/g, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return xmlText.slice(0, 20000) || 'Document imported for live presentation.';
}

app.post('/api/live-classes/:liveId/presentation-upload', requireTeacherFeature('live-class'), (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const liveId = String(req.params.liveId);
  const liveCls = db.liveClasses.find(l => l.id === liveId);
  if (!liveCls || !canAccessClassroom(authUser.id, liveCls.classroomId)) {
    return res.status(403).json({ error: 'Access denied' });
  }

  presentationUpload.single('file')(req, res, (err: any) => {
    if (err || !req.file) {
      return res.status(400).json({ error: err?.message || 'Please select a PDF, Doc, or Image file (max 10 MB).' });
    }
    const ext = path.extname(req.file.originalname || '').toLowerCase();
    const mime = (req.file.mimetype || '').toLowerCase();
    const title = req.file.originalname || 'Presentation Slide';
    const room = getOrCreateLiveRoom(liveId);

    if (ext === '.pdf' || mime === 'application/pdf' || mime.startsWith('image/') || ['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
      const safeExt = ext || (mime === 'application/pdf' ? '.pdf' : '.png');
      const fileName = `pres-${crypto.randomBytes(12).toString('hex')}${safeExt}`;
      fs.writeFileSync(path.join(UPLOADS_DIR, fileName), req.file.buffer);
      const kind: 'pdf' | 'image' = safeExt === '.pdf' ? 'pdf' : 'image';
      const presentation: LivePresentation = {
        kind,
        title,
        fileUrl: `/api/live-classes/${encodeURIComponent(liveId)}/presentation-file/${encodeURIComponent(fileName)}`
      };
      room.presentation = presentation;
      room.stageMode = 'whiteboard';
      broadcastRoom(room, 'presentation-updated', { presentation, stageMode: 'whiteboard' });
      return res.json({ success: true, presentation });
    }

    if (['.txt', '.md', '.csv', '.doc', '.docx'].includes(ext) || mime.includes('word') || mime.startsWith('text/')) {
      const textContent = extractReadableTextFromDocBuffer(req.file.buffer, ext);
      const presentation: LivePresentation = {
        kind: 'doc',
        title,
        textContent
      };
      room.presentation = presentation;
      room.stageMode = 'whiteboard';
      broadcastRoom(room, 'presentation-updated', { presentation, stageMode: 'whiteboard' });
      return res.json({ success: true, presentation });
    }

    return res.status(400).json({ error: 'Supported presentation formats: PDF, DOC/DOCX, TXT, PNG, JPG, WEBP.' });
  });
});

app.get('/api/live-classes/:liveId/presentation-file/:fileName', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const liveId = String(req.params.liveId);
  const liveCls = db.liveClasses.find(l => l.id === liveId);
  if (!liveCls || (authUser.role !== 'Owner' && !canAccessClassroom(authUser.id, liveCls.classroomId))) {
    return res.status(403).json({ error: 'Access denied' });
  }
  const safeName = path.basename(String(req.params.fileName));
  if (!safeName.startsWith('pres-')) {
    return res.status(404).json({ error: 'File not found' });
  }
  const fullPath = path.join(UPLOADS_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'File missing' });
  }
  const ext = path.extname(safeName).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp'
  };
  if (mimeMap[ext]) {
    res.setHeader('Content-Type', mimeMap[ext]);
  }
  res.setHeader('Content-Disposition', 'inline');
  res.sendFile(fullPath);
});

// 8. Recordings - scoped to active classroom
app.get('/api/recordings', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const activeId = getUserActiveClassroomId(authUser.id);
  const recordings = activeId
    ? db.recordings.filter(r => r.classroomId === activeId)
    : [];
  res.json({ recordings });
});

app.post('/api/recordings', requireTeacherFeature('recording'), (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const activeId = getUserActiveClassroomId(authUser.id);
  if (!activeId) {
    return res.status(400).json({ error: 'Create a classroom first' });
  }
  const { title, teacher, subject, duration, thumbnailUrl } = req.body;
  if (!title?.trim()) {
    return res.status(400).json({ error: 'Recording title is required' });
  }
  const safeThumb =
    typeof thumbnailUrl === 'string' && /^https?:\/\//i.test(thumbnailUrl.trim())
      ? thumbnailUrl.trim()
      : '';
  const newRec = {
    id: `rec-${Date.now()}`,
    classroomId: activeId,
    title: title.trim(),
    teacher: teacher?.trim() || authUser.name,
    subject: subject?.trim() || 'General',
    date: formatToday(),
    duration: duration?.trim() || '30:00',
    views: 0,
    thumbnailUrl: safeThumb,
    chapters: []
  };
  db.recordings.unshift(newRec);
  saveDb();
  res.json({ success: true, recording: newRec });
});

// Upload a recorded live class video or manual video recording to Recordings folder
app.post('/api/recordings/upload', requireTeacherFeature('recording'), (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const activeId = getUserActiveClassroomId(authUser.id);
  if (!activeId) {
    return res.status(400).json({ error: 'Create a classroom first' });
  }

  noteUpload.single('file')(req, res, async (err: any) => {
    if (err || !req.file) {
      return res.status(400).json({ error: err?.message || 'Please attach a video file.' });
    }
    const rawSize = req.file.size;
    let storedFilename = req.file.filename;
    let storedSize = rawSize;

    // Optimize video with H.264/AAC +faststart if possible
    const optFilename = `${path.parse(req.file.filename).name}-rec.mp4`;
    const optPath = path.join(UPLOADS_DIR, optFilename);
    const ok = await compressVideoWithFfmpeg(req.file.path, optPath);
    if (ok) {
      try {
        const optStat = fs.statSync(optPath);
        if (optStat.size > 0 && optStat.size < rawSize) {
          fs.unlinkSync(req.file.path);
          storedFilename = optFilename;
          storedSize = optStat.size;
        } else {
          fs.unlinkSync(optPath);
        }
      } catch {
        try { if (fs.existsSync(optPath)) fs.unlinkSync(optPath); } catch { }
      }
    } else {
      try { if (fs.existsSync(optPath)) fs.unlinkSync(optPath); } catch { }
    }

    const recId = `rec-${Date.now()}`;
    const newRec = {
      id: recId,
      classroomId: activeId,
      title: String(req.body?.title || 'Recorded Live Class').trim().slice(0, 160),
      teacher: String(req.body?.teacher || authUser.name).trim(),
      subject: String(req.body?.subject || 'General').trim(),
      duration: String(req.body?.duration || '00:00').trim(),
      date: formatToday(),
      fileId: storedFilename,
      videoUrl: `/api/recordings/${encodeURIComponent(recId)}/stream`,
      size: formatReadableSize(storedSize)
    };
    db.recordings.unshift(newRec);
    saveDb();
    res.json({ success: true, recording: newRec });
  });
});

app.get('/api/recordings/:recId/stream', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const recId = String(req.params.recId);
  const rec = db.recordings.find(r => r.id === recId);
  if (!rec || (authUser.role !== 'Owner' && !canAccessClassroom(authUser.id, rec.classroomId))) {
    return res.status(404).json({ error: 'Recording not found' });
  }
  if (!rec.fileId) {
    return res.status(404).json({ error: 'No video file attached to this recording' });
  }
  const fullPath = path.join(UPLOADS_DIR, path.basename(rec.fileId));
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Recording file missing on disk' });
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.setHeader('Content-Type', ext === '.webm' ? 'video/webm' : 'video/mp4');
  res.setHeader('Content-Disposition', 'inline');
  res.sendFile(fullPath);
});

app.delete('/api/recordings/:recId', requireTeacherFeature('recording'), (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const recId = String(req.params.recId);
  const idx = db.recordings.findIndex(r => r.id === recId);
  if (idx === -1 || !canAccessClassroom(authUser.id, db.recordings[idx].classroomId)) {
    return res.status(404).json({ error: 'Recording not found' });
  }
  const rec = db.recordings[idx];
  if (rec.fileId) {
    const fPath = path.join(UPLOADS_DIR, path.basename(rec.fileId));
    if (fs.existsSync(fPath)) {
      try { fs.unlinkSync(fPath); } catch { }
    }
  }
  db.recordings.splice(idx, 1);
  saveDb();
  res.json({ success: true });
});

// 9. Fees
function formatFeesForUser(user: StoredUser) {
  const all = db.fees?.installments || [];
  let visible: any[];
  if (user.role === 'Owner') {
    visible = all;
  } else if (user.role === 'Teacher') {
    visible = all.filter((i: any) => !i.teacherId || i.teacherId === user.id);
  } else {
    const roll = (user.rollNo || '').trim().toLowerCase();
    const email = (user.email || '').trim().toLowerCase();
    visible = all.filter((i: any) => {
      if (i.studentId && i.studentId === user.id) return true;
      const reg = String(i.registrationId || '').trim().toLowerCase();
      if (reg && (reg === roll || reg === email)) return true;
      return !i.studentId && !reg;
    });
  }
  const totalFee = visible.reduce((sum: number, i: any) => sum + Number(i.amount || 0), 0);
  const paidFee = visible
    .filter((i: any) => i.status === 'paid')
    .reduce((sum: number, i: any) => sum + Number(i.amount || 0), 0);
  return {
    totalFee,
    paidFee,
    pendingFee: Math.max(0, totalFee - paidFee),
    currency: db.fees?.currency || '₹',
    installments: visible
  };
}

app.get('/api/fees', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  res.json(formatFeesForUser(authUser));
});

app.post('/api/fees/installments', requireTeacherFeature('fees'), (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const { title, month, amount, dueDate, registrationId, registrationIds } = req.body;
  const numericAmount = Number(amount);
  if (!title?.trim() || !numericAmount || numericAmount <= 0) {
    return res.status(400).json({ error: 'Valid title and amount are required' });
  }

  let regList: string[] = [];
  if (Array.isArray(registrationIds)) {
    regList = registrationIds.map((r: any) => String(r || '').trim()).filter(Boolean);
  } else if (typeof registrationIds === 'string' && registrationIds.trim()) {
    regList = registrationIds.split(/[\n,;]+/).map((r: string) => r.trim()).filter(Boolean);
  } else if (typeof registrationId === 'string' && registrationId.trim()) {
    regList = [registrationId.trim()];
  }
  regList = Array.from(new Set(regList));
  if (regList.length === 0) regList = [''];

  const created: any[] = [];
  for (let idx = 0; idx < regList.length; idx++) {
    const rid = regList[idx];
    const student = rid
      ? db.users.find(
          u =>
            (u.rollNo && u.rollNo.trim().toLowerCase() === rid.toLowerCase()) ||
            u.email.trim().toLowerCase() === rid.toLowerCase()
        )
      : undefined;
    const inst = {
      id: `inst-${Date.now()}-${idx}`,
      title: title.trim(),
      month: month?.trim() || formatToday(),
      amount: numericAmount,
      status: 'pending' as const,
      dueDate: dueDate?.trim() || formatToday(),
      teacherId: authUser.id,
      teacherName: authUser.name,
      studentId: student?.id || undefined,
      studentName: student?.name || undefined,
      registrationId: rid || undefined
    };
    db.fees.installments.push(inst);
    db.fees.totalFee += numericAmount;
    db.fees.pendingFee += numericAmount;
    created.push(inst);
  }
  saveDb();
  res.json({ success: true, count: created.length, created, installment: created[0], fees: formatFeesForUser(authUser) });
});

app.post('/api/fees/pay', (req: Request, res: Response) => {
  const { installmentId } = req.body;
  const inst = db.fees.installments.find(i => i.id === installmentId);
  if (inst) {
    if (inst.status === 'paid') {
      return res.json({ success: true, message: 'Already paid', installment: inst });
    }
    inst.status = 'paid';
    inst.paidDate = formatToday();
    inst.receiptNumber = `EDU-REC-${Date.now().toString().slice(-4)}`;
    db.fees.paidFee += inst.amount;
    db.fees.pendingFee = Math.max(0, db.fees.pendingFee - inst.amount);
    saveDb();
    return res.json({ success: true, message: 'Fee paid successfully!', installment: inst });
  }
  res.status(404).json({ error: 'Installment not found' });
});

// 10. Tests - scoped to active classroom (Redis-cached)
app.get('/api/tests', async (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const activeId = getUserActiveClassroomId(authUser.id);
  if (!activeId) return res.json({ tests: [] });

  const cacheKey = `cls:${activeId}:tests:${authUser.role}`;
  const cached = await cacheManager.getJson<{ tests: any[] }>(cacheKey);
  if (cached) return res.json(cached);

  const clsTests = db.tests.filter(t => t.classroomId === activeId);
  const payload =
    authUser.role === 'Teacher'
      ? { tests: clsTests }
      : {
        tests: clsTests.map((t: any) => ({
          ...t,
          questions: Array.isArray(t.questions)
            ? t.questions.map((q: any) => ({
              id: q.id,
              question: q.question,
              options: q.options
            }))
            : []
        }))
      };
  await cacheManager.setJson(cacheKey, payload, 60);
  res.json(payload);
});

app.post('/api/tests', requireTeacherFeature('test'), (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const activeId = getUserActiveClassroomId(authUser.id);
  if (!activeId) {
    return res.status(400).json({ error: 'Create a classroom first' });
  }
  const { title, subject, durationMinutes, questions } = req.body;
  const validQuestions = Array.isArray(questions)
    ? questions.filter((q: any) => q?.question?.trim() && Array.isArray(q.options) && q.options.length >= 2)
    : [];
  if (!title?.trim() || validQuestions.length === 0) {
    return res.status(400).json({ error: 'Test title and at least one valid question are required' });
  }
  const newTest = {
    id: `test-${Date.now()}`,
    classroomId: activeId,
    title: title.trim(),
    subject: subject?.trim() || 'General',
    durationMinutes: Number(durationMinutes) || 15,
    totalMarks: validQuestions.length * 5,
    questionsCount: validQuestions.length,
    status: 'available' as const,
    questions: validQuestions.map((q: any, idx: number) => ({
      id: `q-${Date.now()}-${idx}`,
      question: String(q.question).trim(),
      options: q.options.map((o: any) => String(o).trim()).filter(Boolean),
      correctAnswer: Math.max(0, Math.min(q.options.length - 1, Number(q.correctAnswer) || 0)),
      explanation: String(q.explanation || '').trim()
    }))
  };
  db.tests.unshift(newTest);
  saveDb();
  void cacheManager.invalidatePrefix(`cls:${activeId}:tests:`);
  res.json({ success: true, test: newTest });
});

app.post('/api/tests/:testId/questions', requireTeacherFeature('test'), (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const testId = String(req.params.testId);
  const test = db.tests.find(t => t.id === testId);
  if (!test || !canAccessClassroom(authUser.id, test.classroomId)) {
    return res.status(404).json({ error: 'Test not found' });
  }
  const { questions } = req.body;
  const validQuestions = Array.isArray(questions)
    ? questions.filter((q: any) => q?.question?.trim() && Array.isArray(q.options) && q.options.length >= 2)
    : [];
  if (validQuestions.length === 0) {
    return res.status(400).json({ error: 'Provide at least one valid question with 2+ options' });
  }
  const formatted = validQuestions.map((q: any, idx: number) => ({
    id: `q-${Date.now()}-${idx}`,
    question: String(q.question).trim(),
    options: q.options.map((o: any) => String(o).trim()).filter(Boolean),
    correctAnswer: Math.max(0, Math.min(q.options.length - 1, Number(q.correctAnswer) || 0)),
    explanation: String(q.explanation || '').trim()
  }));
  test.questions = [...(test.questions || []), ...formatted];
  test.questionsCount = test.questions.length;
  test.totalMarks = test.questions.length * 5;
  saveDb();
  void cacheManager.invalidatePrefix(`cls:${test.classroomId}:tests:`);
  res.json({ success: true, added: formatted.length, test });
});

app.delete('/api/tests/:testId', requireTeacherFeature('test'), (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const testId = String(req.params.testId);
  const idx = db.tests.findIndex(t => t.id === testId);
  if (idx === -1 || !canAccessClassroom(authUser.id, db.tests[idx].classroomId)) {
    return res.status(404).json({ error: 'Test not found' });
  }
  const clsId = db.tests[idx].classroomId;
  db.tests.splice(idx, 1);
  saveDb();
  void cacheManager.invalidatePrefix(`cls:${clsId}:tests:`);
  res.json({ success: true });
});

app.post('/api/tests/:testId/submit', (req: Request, res: Response) => {
  const testId = String(req.params.testId);
  const answers = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
  const test = db.tests.find(t => t.id === testId);
  if (!test) return res.status(404).json({ error: 'Test not found' });

  let score = 0;
  test.questions.forEach((q: any) => {
    if (answers[q.id] === q.correctAnswer) {
      score += test.totalMarks / test.questions.length;
    }
  });

  test.status = 'completed';
  test.score = score;
  test.completedAt = formatToday();
  saveDb();

  res.json({
    success: true,
    score,
    totalMarks: test.totalMarks,
    percentage: Math.round((score / test.totalMarks) * 100),
    review: test.questions.map((q: any) => ({
      id: q.id,
      question: q.question,
      userAnswer: answers[q.id],
      correctAnswer: q.correctAnswer,
      isCorrect: answers[q.id] === q.correctAnswer,
      explanation: q.explanation
    }))
  });
});

// 11. Chat - scoped to active classroom
app.get('/api/chats', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const activeId = getUserActiveClassroomId(authUser.id);
  const cls = activeId ? db.classrooms.find(c => c.id === activeId) : null;
  const messages = activeId
    ? db.chatMessages
      .filter(m => m.classroomId === activeId)
      .map(m => ({
        ...m,
        isSelf: m.senderUserId ? m.senderUserId === authUser.id : m.senderName === authUser.name
      }))
    : [];
  res.json({ messages, chatMuted: Boolean((cls as any)?.chatMuted) });
});

app.post('/api/chats', (req: Request, res: Response) => {
  const { text } = req.body;
  if (!text?.trim()) return res.status(400).json({ error: 'Message text required' });
  const authUser = (req as any).user as StoredUser;
  const activeId = getUserActiveClassroomId(authUser.id);
  if (!activeId) return res.status(400).json({ error: 'Join or create a classroom first' });
  const cls = db.classrooms.find(c => c.id === activeId) as any;
  if (authUser.role !== 'Teacher' && cls?.chatMuted) {
    return res.status(403).json({ error: 'Chat is currently muted by the teacher.' });
  }
  const newMsg = {
    id: `msg-${Date.now()}`,
    classroomId: activeId,
    senderUserId: authUser.id,
    senderName: authUser.name,
    senderRole: authUser.role === 'Teacher' ? 'teacher' : 'student',
    text: String(text).trim().slice(0, 2000),
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    isSelf: true
  };
  db.chatMessages.push(newMsg);
  saveDb();
  res.json({ success: true, message: newMsg });
});

app.post('/api/chats/mute', requireTeacher, (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const activeId = getUserActiveClassroomId(authUser.id);
  const cls = activeId ? (db.classrooms.find(c => c.id === activeId) as any) : null;
  if (!cls) return res.status(400).json({ error: 'No active classroom' });
  cls.chatMuted = typeof req.body?.muted === 'boolean' ? req.body.muted : !cls.chatMuted;
  saveDb();
  res.json({ success: true, chatMuted: Boolean(cls.chatMuted) });
});

// 12. Homework - scoped to active classroom
app.get('/api/homework', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const activeId = getUserActiveClassroomId(authUser.id);
  const homework = activeId
    ? db.homework.filter(h => h.classroomId === activeId)
    : [];
  res.json({ homework });
});

app.post('/api/homework', requireTeacherFeature('homework'), (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const activeId = getUserActiveClassroomId(authUser.id);
  if (!activeId) return res.status(400).json({ error: 'Create a classroom first' });
  const { title, subject, dueDate, description } = req.body;
  if (!title?.trim()) {
    return res.status(400).json({ error: 'Homework title is required' });
  }
  const newHw = {
    id: `hw-${Date.now()}`,
    classroomId: activeId,
    title: title.trim(),
    subject: subject?.trim() || 'General',
    assignedDate: formatToday(),
    dueDate: dueDate?.trim() || formatToday(),
    status: 'pending' as const,
    description: description?.trim() || ''
  };
  db.homework.unshift(newHw);
  saveDb();
  res.json({ success: true, homework: newHw });
});

app.post('/api/homework/:id/submit', (req: Request, res: Response) => {
  const { id } = req.params;
  const { notes } = req.body;
  const hw = db.homework.find(h => h.id === id);
  if (hw) {
    hw.status = 'submitted';
    hw.submissionDate = formatToday();
    hw.feedback = notes ? `Submitted notes: ${notes}` : 'Submitted for review.';
    saveDb();
    return res.json({ success: true, message: 'Homework submitted!', homework: hw });
  }
  res.status(404).json({ error: 'Homework not found' });
});

app.post('/api/homework/:id/grade', requireTeacher, (req: Request, res: Response) => {
  const { id } = req.params;
  const { grade, feedback } = req.body;
  const hw = db.homework.find(h => h.id === id);
  if (!hw) return res.status(404).json({ error: 'Homework not found' });
  hw.status = 'graded';
  hw.grade = grade?.trim() || 'A';
  if (feedback?.trim()) hw.feedback = feedback.trim();
  saveDb();
  res.json({ success: true, homework: hw });
});

// 13. Doubts & Backend AI Integration (Gemini + ChatGPT — Keys Stay Strictly on Server)
async function askGeminiApi(question: string, subject: string): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  const prompt = `You are a helpful academic tutor for Educare. Subject: ${subject}.\nAnswer this student doubt clearly, concisely, and step-by-step:\n\n${question}`;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 1024 }
    })
  });
  if (!res.ok) {
    throw new Error(`Gemini API error (${res.status})`);
  }
  const data: any = await res.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p: any) => p?.text || '')
    .join('')
    .trim();
  return text || null;
}

async function askOpenAiApi(question: string, subject: string): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;
  const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      max_tokens: 1024,
      messages: [
        {
          role: 'system',
          content: `You are a helpful academic tutor for Educare. Subject: ${subject}. Answer student doubts clearly, concisely, and step-by-step.`
        },
        { role: 'user', content: question }
      ]
    })
  });
  if (!res.ok) {
    throw new Error(`OpenAI API error (${res.status})`);
  }
  const data: any = await res.json();
  const text = data?.choices?.[0]?.message?.content?.trim();
  return text || null;
}

async function askSmartAssistant(prompt: string, subject = 'General'): Promise<string | null> {
  const first = await askGeminiApi(prompt, subject).catch(() => null);
  if (first) return first;
  return askOpenAiApi(prompt, subject).catch(() => null);
}

// Smart Study Assistant: Summarize notes (Student & Teacher)
app.post('/api/assistant/summarize', async (req: Request, res: Response) => {
  const text = String(req.body?.text || '').trim().slice(0, 6000);
  const subject = String(req.body?.subject || 'General').trim().slice(0, 60);
  if (text.length < 20) {
    return res.status(400).json({ error: 'Please provide at least 20 characters of notes to summarize.' });
  }
  const hasAnyKey = Boolean(process.env.GEMINI_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim());
  if (!hasAnyKey) {
    return res.status(503).json({
      error: 'Smart study assistant is not configured on the server yet.'
    });
  }
  const prompt = `Summarize the following study notes into:\n1. Concise Key Points (bullet list)\n2. Important Definitions/Formulas\n3. 3 Quick Revision Questions\n\nNotes:\n${text}`;
  const summary = await askSmartAssistant(prompt, subject);
  if (!summary) {
    return res.status(502).json({ error: 'Could not generate summary right now. Please try again.' });
  }
  res.json({ success: true, summary });
});

// Smart Test Assistant: Generate MCQ questions from a topic (Teacher only)
app.post('/api/assistant/quiz-generate', requireTeacher, async (req: Request, res: Response) => {
  const topic = String(req.body?.topic || '').trim().slice(0, 200);
  const subject = String(req.body?.subject || 'General').trim().slice(0, 60);
  const count = Math.max(1, Math.min(10, Math.round(Number(req.body?.count) || 5)));
  if (!topic) {
    return res.status(400).json({ error: 'Topic is required to generate questions.' });
  }
  const hasAnyKey = Boolean(process.env.GEMINI_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim());
  if (!hasAnyKey) {
    return res.status(503).json({
      error: 'Smart question generator is not configured on the server yet.'
    });
  }
  const prompt = `Generate exactly ${count} multiple-choice questions on "${topic}" (Subject: ${subject}). Return ONLY a valid JSON array with no markdown fences, where each item has: {"question": string, "options": [string, string, string, string], "correctIndex": number (0-3), "explanation": string}.`;
  const raw = await askSmartAssistant(prompt, subject);
  if (!raw) {
    return res.status(502).json({ error: 'Could not generate questions right now. Please try again.' });
  }
  try {
    const cleaned = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    const match = cleaned.match(/\[[\s\S]*\]/);
    const parsed = JSON.parse(match ? match[0] : cleaned);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('Invalid format');
    }
    res.json({ success: true, questions: parsed.slice(0, count) });
  } catch {
    res.status(502).json({ error: 'Generated output could not be parsed cleanly. Please try again.' });
  }
});

app.get('/api/ai/status', (_req: Request, res: Response) => {
  res.json({
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    chatgptConfigured: Boolean(process.env.OPENAI_API_KEY?.trim())
  });
});

app.get('/api/doubts', (_req: Request, res: Response) => {
  res.json({ doubts: db.doubts });
});

app.post('/api/doubts', async (req: Request, res: Response) => {
  const { question, subject, provider } = req.body || {};
  if (!question?.trim()) return res.status(400).json({ error: 'Question required' });

  const cleanQuestion = String(question).trim().slice(0, 2000);
  const cleanSubject = String(subject || 'General').trim().slice(0, 100);
  const requestedProvider = ['gemini', 'chatgpt', 'faculty', 'auto'].includes(provider)
    ? (provider as 'gemini' | 'chatgpt' | 'faculty' | 'auto')
    : 'auto';

  const newDoubt: any = {
    id: `dbt-${Date.now()}`,
    question: cleanQuestion,
    subject: cleanSubject,
    status: 'pending' as const,
    askedAt: formatToday()
  };

  let aiNotice: string | undefined;
  if (requestedProvider !== 'faculty') {
    const order: ('gemini' | 'chatgpt')[] =
      requestedProvider === 'chatgpt'
        ? ['chatgpt', 'gemini']
        : ['gemini', 'chatgpt'];

    for (const engine of order) {
      try {
        const aiText =
          engine === 'gemini'
            ? await askGeminiApi(cleanQuestion, cleanSubject)
            : await askOpenAiApi(cleanQuestion, cleanSubject);
        if (aiText) {
          newDoubt.answer = aiText;
          newDoubt.answeredBy = 'Educare AI';
          newDoubt.status = 'resolved';
          break;
        }
      } catch {
        aiNotice = 'Instant AI response is temporarily unavailable. Your doubt has been saved for your teacher.';
      }
    }

    if (!newDoubt.answer && !aiNotice) {
      const hasAnyKey = Boolean(process.env.GEMINI_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim());
      if (!hasAnyKey) {
        aiNotice = 'Your doubt has been saved and forwarded to your teacher.';
      }
    }
  }

  db.doubts.unshift(newDoubt);
  saveDb();
  res.json({ success: true, doubt: newDoubt, aiNotice });
});

app.post('/api/doubts/:id/answer', requireTeacher, (req: Request, res: Response) => {
  const { id } = req.params;
  const { answer } = req.body;
  if (!answer?.trim()) return res.status(400).json({ error: 'Answer text is required' });
  const doubt = db.doubts.find(d => d.id === id);
  if (!doubt) return res.status(404).json({ error: 'Doubt not found' });
  const authUser = (req as any).user as StoredUser;
  doubt.status = 'resolved';
  doubt.answer = answer.trim();
  doubt.answeredBy = authUser.name;
  saveDb();
  res.json({ success: true, doubt });
});

// 13b. Monthly & Annual Plans, Refer & Earn, and Coupon Codes
function validateCouponForAmount(code: string, amountINR: number) {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) return { valid: false, error: 'Coupon code is required.' };
  const coupons = (db.coupons || []) as any[];
  const coupon = coupons.find((c) => String(c.code).toUpperCase() === cleanCode);
  if (!coupon) return { valid: false, error: 'Invalid coupon code.' };
  if (!coupon.active) return { valid: false, error: 'This coupon is currently paused.' };
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    return { valid: false, error: 'This coupon has expired.' };
  }
  if (coupon.maxUses > 0 && (coupon.usedCount || 0) >= coupon.maxUses) {
    return { valid: false, error: 'This coupon has reached its usage limit.' };
  }
  if (amountINR < (Number(coupon.minAmount) || 0)) {
    return { valid: false, error: `Minimum plan amount ₹${coupon.minAmount} required for this coupon.` };
  }
  const discountAmount =
    coupon.discountType === 'percent'
      ? Math.round((amountINR * Math.min(100, Number(coupon.discountValue) || 0)) / 100)
      : Math.min(amountINR, Math.round(Number(coupon.discountValue) || 0));
  return {
    valid: true,
    coupon,
    discountAmount,
    originalPrice: amountINR,
    finalPrice: Math.max(0, amountINR - discountAmount)
  };
}

app.get('/api/plans', (_req: Request, res: Response) => {
  res.json({ plans: Object.values(getActivePlanCatalog()) });
});

app.post('/api/coupons/validate', (req: Request, res: Response) => {
  const { code, planId } = req.body || {};
  const plan = getActivePlanCatalog()[planId as PlanId];
  if (!plan) return res.status(400).json({ valid: false, error: 'Invalid plan selected.' });
  const result = validateCouponForAmount(code, plan.priceINR);
  if (!result.valid) return res.status(400).json(result);
  res.json({
    valid: true,
    code: result.coupon.code,
    discountType: result.coupon.discountType,
    discountValue: result.coupon.discountValue,
    discountAmount: result.discountAmount,
    originalPrice: result.originalPrice,
    finalPrice: result.finalPrice
  });
});

app.post('/api/plans/subscribe', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const { planId, couponCode, useWallet } = req.body || {};
  const plan = getActivePlanCatalog()[planId as PlanId];
  if (!plan) return res.status(400).json({ error: 'Invalid plan selected.' });

  let payable = plan.priceINR;
  let couponDiscount = 0;
  let appliedCoupon: any = null;

  if (couponCode?.trim() && plan.priceINR > 0) {
    const check = validateCouponForAmount(couponCode, plan.priceINR);
    if (!check.valid) return res.status(400).json({ error: check.error });
    couponDiscount = check.discountAmount || 0;
    payable = check.finalPrice || 0;
    appliedCoupon = check.coupon;
  }

  let walletUsed = 0;
  if (useWallet && payable > 0 && (authUser.walletCredits || 0) > 0) {
    walletUsed = Math.min(payable, Number(authUser.walletCredits || 0));
    payable -= walletUsed;
    authUser.walletCredits = Math.max(0, Number(authUser.walletCredits || 0) - walletUsed);
  }

  if (appliedCoupon) {
    appliedCoupon.usedCount = (appliedCoupon.usedCount || 0) + 1;
  }

  authUser.planId = plan.id;
  authUser.storageLimitBytes = plan.storageLimitBytes;
  authUser.enabledFeatures = [...plan.features];
  saveDb();

  res.json({
    success: true,
    plan,
    couponDiscount,
    walletUsed,
    amountPaid: payable,
    user: sanitizeUser(authUser)
  });
});

// Refer & Earn
app.get('/api/referrals/me', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const code = ensureReferralCode(authUser);
  saveDb();
  const referrals = db.users
    .filter(u => u.referredBy === authUser.id)
    .map(u => ({ id: u.id, name: u.name, role: u.role, joinedAt: u.createdAt, reward: 200 }));
  res.json({
    referralCode: code,
    walletCredits: Number(authUser.walletCredits || 0),
    referralCount: referrals.length,
    rewardPerReferral: 200,
    alreadyReferred: Boolean(authUser.referredBy),
    referrals
  });
});

app.post('/api/referrals/apply', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const cleanCode = String(req.body?.code || '').trim().toUpperCase();
  if (!cleanCode) return res.status(400).json({ error: 'Enter a referral code.' });
  if (authUser.referredBy) {
    return res.status(400).json({ error: 'You have already applied a referral code.' });
  }
  const referrer = db.users.find(u => ensureReferralCode(u).toUpperCase() === cleanCode);
  if (!referrer) return res.status(404).json({ error: 'Referral code not found.' });
  if (referrer.id === authUser.id) {
    return res.status(400).json({ error: 'You cannot use your own referral code.' });
  }

  authUser.referredBy = referrer.id;
  authUser.walletCredits = Number(authUser.walletCredits || 0) + 100;
  referrer.walletCredits = Number(referrer.walletCredits || 0) + 200;
  referrer.referralCount = Number(referrer.referralCount || 0) + 1;
  saveDb();

  res.json({
    success: true,
    message: 'Referral applied! ₹100 bonus added to your wallet.',
    walletCredits: authUser.walletCredits,
    user: sanitizeUser(authUser)
  });
});

// Owner Coupon Management
app.get('/api/owner/coupons', requireOwner, (_req: Request, res: Response) => {
  res.json({ coupons: db.coupons || [] });
});

app.post('/api/owner/coupons', requireOwner, (req: Request, res: Response) => {
  const { code, discountType, discountValue, minAmount, maxUses, expiresAt } = req.body || {};
  const cleanCode = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!cleanCode || cleanCode.length < 3) {
    return res.status(400).json({ error: 'Coupon code must be at least 3 alphanumeric characters.' });
  }
  db.coupons = db.coupons || [];
  if (db.coupons.some(c => String(c.code).toUpperCase() === cleanCode)) {
    return res.status(409).json({ error: 'A coupon with this code already exists.' });
  }
  const numVal = Number(discountValue);
  if (!Number.isFinite(numVal) || numVal <= 0) {
    return res.status(400).json({ error: 'Discount value must be greater than 0.' });
  }
  const coupon = {
    id: `cpn-${Date.now()}`,
    code: cleanCode,
    discountType: discountType === 'flat' ? 'flat' : 'percent',
    discountValue: discountType === 'percent' ? Math.min(100, numVal) : numVal,
    minAmount: Math.max(0, Number(minAmount) || 0),
    maxUses: Math.max(0, Number(maxUses) || 0),
    usedCount: 0,
    expiresAt: expiresAt ? String(expiresAt) : '',
    active: true,
    createdAt: formatToday()
  };
  db.coupons.unshift(coupon);
  saveDb();
  res.json({ success: true, coupon });
});

app.post('/api/owner/coupons/:id/toggle', requireOwner, (req: Request, res: Response) => {
  const id = String(req.params.id);
  const coupon = (db.coupons || []).find(c => c.id === id);
  if (!coupon) return res.status(404).json({ error: 'Coupon not found' });
  coupon.active = !coupon.active;
  saveDb();
  res.json({ success: true, coupon });
});

app.delete('/api/owner/coupons/:id', requireOwner, (req: Request, res: Response) => {
  const id = String(req.params.id);
  db.coupons = (db.coupons || []).filter(c => c.id !== id);
  saveDb();
  res.json({ success: true });
});

// 13c. Teacher Course Selling & Earnings
function generateEnrollmentId(): string {
  return `EDU-CRS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function enrollStudentInCourse(buyer: StoredUser, course: any): string {
  buyer.enrolledCourses = Array.isArray(buyer.enrolledCourses) ? buyer.enrolledCourses : [];
  const existing = buyer.enrolledCourses.find(ec => ec.courseId === course.id);
  const enrollmentId = existing?.enrollmentId || generateEnrollmentId();
  if (!existing) {
    buyer.enrolledCourses.unshift({
      courseId: course.id,
      enrollmentId,
      title: course.title,
      teacherId: course.teacherId,
      teacherName: course.teacherName,
      classroomId: course.classroomId || '',
      enrolledAt: formatToday()
    });
  }
  if (course.classroomId) {
    const cls = db.classrooms.find(c => c.id === course.classroomId);
    if (cls) {
      cls.memberIds = Array.isArray(cls.memberIds) ? cls.memberIds : [];
      if (!cls.memberIds.includes(buyer.id)) {
        cls.memberIds.push(buyer.id);
        cls.studentCount = (cls.studentCount || 0) + 1;
      }
      db.userActiveClassrooms = db.userActiveClassrooms || {};
      db.userActiveClassrooms[buyer.id] = cls.id;
    }
  }
  return enrollmentId;
}

app.get('/api/courses', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const all = db.courses || [];
  if (authUser.role === 'Teacher') {
    const mine = all.filter(c => c.teacherId === authUser.id);
    const totalEarned = mine.reduce((sum, c) => sum + (Number(c.totalEarned) || 0), 0);
    const totalSales = mine.reduce((sum, c) => sum + (Number(c.salesCount) || 0), 0);
    return res.json({ courses: mine, totalEarned, totalSales });
  }
  const enrolledMap = new Map(
    (authUser.enrolledCourses || []).map(ec => [ec.courseId, ec])
  );
  const enriched = all.map(c => {
    const ec = enrolledMap.get(c.id);
    return {
      ...c,
      enrolled: Boolean(ec),
      enrollmentId: ec?.enrollmentId || '',
      enrolledAt: ec?.enrolledAt || ''
    };
  });
  res.json({ courses: enriched });
});

app.post('/api/courses', requireTeacher, (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const effPlan = getEffectiveTeacherPlan(authUser);
  const planObj = getActivePlanCatalog()[effPlan.planId];
  const maxCourses = Math.max(1, Number(planObj?.maxCourses || 1));
  const myCourseCount = (db.courses || []).filter(c => c.teacherId === authUser.id).length;
  if (myCourseCount >= maxCourses) {
    return res.status(403).json({
      error: `Your ${planObj?.name || effPlan.planId} plan allows up to ${maxCourses} course${maxCourses === 1 ? '' : 's'}. Upgrade your plan to add more courses.`
    });
  }
  const { title, subject, priceINR, description, classroomId } = req.body || {};
  if (!title?.trim()) return res.status(400).json({ error: 'Course title is required.' });
  const price = Math.max(0, Math.round(Number(priceINR) || 0));
  const newCourse = {
    id: `crs-${Date.now()}`,
    teacherId: authUser.id,
    teacherName: authUser.name,
    classroomId: classroomId || getUserActiveClassroomId(authUser.id) || '',
    title: String(title).trim().slice(0, 120),
    subject: String(subject || 'General').trim().slice(0, 60),
    priceINR: price,
    description: String(description || '').trim().slice(0, 400),
    salesCount: 0,
    totalEarned: 0,
    createdAt: formatToday()
  };
  db.courses = db.courses || [];
  db.courses.unshift(newCourse);
  const courseNotif = {
    id: `ntf-crs-${Date.now()}`,
    title: 'New Course Available!',
    message: `${authUser.name} published "${newCourse.title}" (${newCourse.priceINR > 0 ? `₹${newCourse.priceINR}` : 'FREE'}). Check Courses from Teachers on your dashboard!`,
    senderName: authUser.name,
    senderRole: 'Teacher',
    scope: 'all',
    classroomId: '',
    createdAt: new Date().toISOString()
  };
  db.notifications = db.notifications || [];
  db.notifications.unshift(courseNotif);
  pushNotificationToUsers(courseNotif);
  saveDb();
  res.json({ success: true, course: newCourse });
});

app.delete('/api/courses/:id', requireTeacher, (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const id = String(req.params.id);
  const idx = (db.courses || []).findIndex(c => c.id === id && c.teacherId === authUser.id);
  if (idx === -1) return res.status(404).json({ error: 'Course not found.' });
  db.courses!.splice(idx, 1);
  saveDb();
  res.json({ success: true });
});

app.post('/api/courses/:id/buy', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const id = String(req.params.id);
  const course = (db.courses || []).find(c => c.id === id);
  if (!course) return res.status(404).json({ error: 'Course not found.' });

  // SECURITY: Block direct free enrollment bypass on paid courses
  if (Number(course.priceINR || 0) > 0) {
    return res.status(402).json({
      error: 'Payment required. Please complete checkout via the Payment Gateway or Teacher UPI/QR to enroll in this course.'
    });
  }

  const alreadyEnrolled = (authUser.enrolledCourses || []).some(ec => ec.courseId === course.id);
  if (!alreadyEnrolled) {
    course.salesCount = (Number(course.salesCount) || 0) + 1;
  }
  const enrollmentId = enrollStudentInCourse(authUser, course);
  saveDb();
  res.json({
    success: true,
    enrollmentId,
    classroomId: course.classroomId || '',
    course
  });
});

// 13d. Real-Time Push Notifications (Owner & Teacher -> Students)
const notificationClients = new Map<string, Set<Response>>();

function pushNotificationToUsers(notif: any) {
  for (const [userId, resSet] of notificationClients.entries()) {
    const user = db.users.find(u => u.id === userId);
    if (!user) continue;
    const isTarget =
      (notif.targetUserId && user.id === notif.targetUserId) ||
      (!notif.targetUserId &&
        (notif.scope === 'all' ||
          (notif.scope === 'classroom' &&
            notif.classroomId &&
            canAccessClassroom(user.id, notif.classroomId))));
    if (!isTarget) continue;
    for (const res of resSet) {
      sendSseEvent(res, 'push-notification', notif);
    }
  }
}

function sendDirectNotification(targetUserId: string, title: string, message: string, senderName: string, senderRole: string) {
  if (!targetUserId) return;
  const notif = {
    id: `ntf-pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    message,
    senderName,
    senderRole,
    scope: 'user',
    targetUserId,
    classroomId: '',
    createdAt: new Date().toISOString()
  };
  db.notifications = db.notifications || [];
  db.notifications.unshift(notif);
  pushNotificationToUsers(notif);
}

app.get('/api/notifications/stream', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let set = notificationClients.get(authUser.id);
  if (!set) {
    set = new Set();
    notificationClients.set(authUser.id, set);
  }
  set.add(res);

  const heartbeat = setInterval(() => {
    try { res.write(': ping\n\n'); } catch { clearInterval(heartbeat); }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    const s = notificationClients.get(authUser.id);
    if (s) {
      s.delete(res);
      if (s.size === 0) notificationClients.delete(authUser.id);
    }
  });
});

app.get('/api/notifications', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const all = db.notifications || [];
  const visible = all.filter(n =>
    authUser.role === 'Owner' ||
    n.scope === 'all' ||
    n.senderId === authUser.id ||
    (n.scope === 'classroom' && n.classroomId && canAccessClassroom(authUser.id, n.classroomId))
  );
  const unreadCount = visible.filter(n => !(n.readBy || []).includes(authUser.id)).length;
  res.json({ notifications: visible.slice(0, 50), unreadCount });
});

app.post('/api/notifications/mark-read', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  for (const n of db.notifications || []) {
    n.readBy = Array.isArray(n.readBy) ? n.readBy : [];
    if (!n.readBy.includes(authUser.id)) {
      n.readBy.push(authUser.id);
    }
  }
  saveDb();
  res.json({ success: true });
});

app.post('/api/notifications/send', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  if (authUser.role !== 'Owner' && authUser.role !== 'Teacher') {
    return res.status(403).json({ error: 'Only Teachers or Platform Owner can send push notifications.' });
  }
  const { title, message, classroomId } = req.body || {};
  if (!title?.trim() || !message?.trim()) {
    return res.status(400).json({ error: 'Title and message are required.' });
  }

  let scope: 'all' | 'classroom' = 'all';
  let targetClsId: string | null = null;
  let targetLabel = 'All Students';

  if (authUser.role === 'Teacher') {
    scope = 'classroom';
    targetClsId = classroomId || getUserActiveClassroomId(authUser.id);
    if (!targetClsId || !canAccessClassroom(authUser.id, targetClsId)) {
      return res.status(400).json({ error: 'Select a valid classroom before sending a notification.' });
    }
    const cls = db.classrooms.find(c => c.id === targetClsId);
    targetLabel = cls ? cls.name : 'Classroom';
  } else if (classroomId) {
    scope = 'classroom';
    targetClsId = String(classroomId);
    const cls = db.classrooms.find(c => c.id === targetClsId);
    targetLabel = cls ? cls.name : 'Classroom';
  }

  const notif = {
    id: `ntf-${Date.now()}`,
    title: String(title).trim().slice(0, 120),
    message: String(message).trim().slice(0, 600),
    senderId: authUser.id,
    senderName: authUser.name,
    senderRole: authUser.role,
    scope,
    classroomId: targetClsId,
    targetLabel,
    readBy: [authUser.id],
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };

  db.notifications = db.notifications || [];
  db.notifications.unshift(notif);
  saveDb();

  pushNotificationToUsers(notif);
  res.json({ success: true, notification: notif });
});

// 13e. Payment Gateway: Razorpay + Manual UPI / QR with Admin Approval
function getPaymentSettings() {
  const saved = db.paymentSettings || { upiId: '', payeeName: 'Educare', manualUpiEnabled: true };
  return {
    upiId: (saved.upiId || process.env.UPI_ID || '').trim(),
    payeeName: (saved.payeeName || process.env.UPI_PAYEE_NAME || 'Educare').trim(),
    manualUpiEnabled: saved.manualUpiEnabled !== false
  };
}

function computeOrderAmount(
  authUser: StoredUser,
  itemType: 'plan' | 'course' | 'fee',
  itemId: string,
  couponCode?: string,
  useWallet?: boolean
): { ok: true; title: string; originalPrice: number; couponDiscount: number; walletUsed: number; finalAmount: number; appliedCoupon: any } | { ok: false; error: string } {
  let originalPrice = 0;
  let title = '';

  if (itemType === 'plan') {
    const plan = getActivePlanCatalog()[itemId as PlanId];
    if (!plan) return { ok: false, error: 'Selected plan not found.' };
    originalPrice = plan.priceINR;
    title = plan.name;
  } else if (itemType === 'course') {
    const course = (db.courses || []).find(c => c.id === itemId);
    if (!course) return { ok: false, error: 'Selected course not found.' };
    originalPrice = Number(course.priceINR || 0);
    title = course.title;
  } else if (itemType === 'fee') {
    const inst = (db.fees?.installments || []).find((i: any) => i.id === itemId);
    if (!inst) return { ok: false, error: 'Fee installment not found.' };
    originalPrice = Number(inst.amount || 0);
    title = inst.title;
  } else {
    return { ok: false, error: 'Invalid payment item type.' };
  }

  let payable = originalPrice;
  let couponDiscount = 0;
  let appliedCoupon: any = null;

  if (couponCode?.trim() && originalPrice > 0) {
    const check = validateCouponForAmount(couponCode, originalPrice);
    if (!check.valid) return { ok: false, error: check.error || 'Invalid coupon code.' };
    couponDiscount = check.discountAmount || 0;
    payable = check.finalPrice || 0;
    appliedCoupon = check.coupon;
  }

  let walletUsed = 0;
  if (useWallet && payable > 0 && (authUser.walletCredits || 0) > 0) {
    walletUsed = Math.min(payable, Number(authUser.walletCredits || 0));
    payable -= walletUsed;
  }

  return { ok: true, title, originalPrice, couponDiscount, walletUsed, finalAmount: payable, appliedCoupon };
}

function fulfillPaymentRecord(record: any) {
  if (!record || record.status === 'paid') return record;
  const buyer = db.users.find(u => u.id === record.userId);

  record.status = 'paid';
  record.paidAt = formatToday();

  if (buyer && record.walletUsed > 0) {
    buyer.walletCredits = Math.max(0, Number(buyer.walletCredits || 0) - Number(record.walletUsed));
  }
  if (record.couponCode) {
    const cpn = (db.coupons || []).find(c => String(c.code).toUpperCase() === String(record.couponCode).toUpperCase());
    if (cpn) cpn.usedCount = (cpn.usedCount || 0) + 1;
  }

  if (record.itemType === 'plan' && buyer) {
    const plan = getActivePlanCatalog()[record.itemId as PlanId];
    if (plan) {
      buyer.planId = plan.id;
      buyer.storageLimitBytes = plan.storageLimitBytes;
      buyer.enabledFeatures = [...plan.features];
    }
  } else if (record.itemType === 'course') {
    const course = (db.courses || []).find(c => c.id === record.itemId);
    if (course) {
      course.salesCount = (Number(course.salesCount) || 0) + 1;
      course.totalEarned = (Number(course.totalEarned) || 0) + Number(record.finalAmount || 0);
      const teacher = db.users.find(u => u.id === course.teacherId);
      if (teacher) {
        teacher.walletCredits = Number(teacher.walletCredits || 0) + Number(record.finalAmount || 0);
      }
      if (buyer) {
        record.enrollmentId = enrollStudentInCourse(buyer, course);
      }
    }
  } else if (record.itemType === 'fee') {
    const inst = (db.fees?.installments || []).find((i: any) => i.id === record.itemId);
    if (inst) {
      inst.status = 'paid';
      inst.paidDate = formatToday();
      inst.receiptNo = record.id.toUpperCase();
      inst.receiptNumber = record.id.toUpperCase();
      db.fees.paidFee = db.fees.installments
        .filter((i: any) => i.status === 'paid')
        .reduce((sum: number, i: any) => sum + Number(i.amount || 0), 0);
      db.fees.pendingFee = Math.max(0, Number(db.fees.totalFee || 0) - db.fees.paidFee);
    }
  }

  saveDb();
  return record;
}

app.get('/api/payments/config', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const itemType = String(req.query.itemType || 'plan');
  const itemId = String(req.query.itemId || '');
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const hasSecret = Boolean(process.env.RAZORPAY_KEY_SECRET?.trim());

  // Platform Owner plans strictly use Razorpay (policy & website approval)
  if (itemType === 'plan') {
    return res.json({
      gateway: 'razorpay',
      razorpayConfigured: Boolean(keyId && hasSecret),
      razorpayKeyId: keyId && hasSecret ? keyId : '',
      manualUpiEnabled: false,
      upiId: '',
      payeeName: 'Educare'
    });
  }

  // Courses & Class Fees strictly use that Teacher's own UPI ID & uploaded QR Code
  let teacher: StoredUser | undefined;
  let itemNote = 'Course Payment';
  let itemAmount = 0;
  if (itemType === 'course') {
    const course = (db.courses || []).find(c => c.id === itemId);
    if (course) {
      teacher = db.users.find(u => u.id === course.teacherId);
      itemNote = course.title || 'Course Payment';
      itemAmount = Number(course.priceINR || 0);
    }
  } else if (itemType === 'fee') {
    const inst = (db.fees?.installments || []).find((i: any) => i.id === itemId);
    if (inst?.teacherId) {
      teacher = db.users.find(u => u.id === inst.teacherId);
      itemNote = inst.title || 'Class Fee';
      itemAmount = Number(inst.amount || 0);
    } else {
      const activeClsId = getUserActiveClassroomId(authUser.id);
      const cls = activeClsId ? db.classrooms.find(c => c.id === activeClsId) : null;
      if (cls) teacher = db.users.find(u => u.id === cls.ownerId);
      itemNote = inst?.title || 'Class Fee';
    }
  }

  const tp = teacher?.paymentProfile;
  const upiId = tp?.upiId || '';
  const payeeName = tp?.payeeName || teacher?.name || 'Teacher';
  const qrUrl = tp?.qrCodeFileId ? `/api/teachers/${encodeURIComponent(teacher!.id)}/qr` : '';
  const teacherRazorpayConfigured = Boolean(tp?.razorpayKeyId && tp?.razorpayKeySecretEnc);
  const teacherEnabledPlatform = tp?.usePlatformGateway !== false;
  const platformRazorpayAvailable = Boolean(keyId && hasSecret) && teacherEnabledPlatform;
  const platformCommissionPct = Math.max(0, Math.min(50, Number(db.paymentSettings?.platformCommissionPct ?? 2)));

  res.json({
    gateway: teacherRazorpayConfigured
      ? 'teacher_razorpay'
      : platformRazorpayAvailable
        ? 'platform_razorpay_for_teacher'
        : 'teacher_upi_qr',
    razorpayConfigured: teacherRazorpayConfigured || platformRazorpayAvailable,
    razorpayKeyId: teacherRazorpayConfigured ? tp!.razorpayKeyId! : platformRazorpayAvailable ? keyId : '',
    teacherRazorpayConfigured,
    platformRazorpayAvailable,
    platformCommissionPct,
    manualUpiEnabled: Boolean(upiId || qrUrl),
    upiId,
    payeeName,
    qrUrl,
    teacherId: teacher?.id || '',
    teacherName: teacher?.name || 'Instructor'
  });
});

app.get('/api/payments/my', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const mine = (db.payments || []).filter(p => p.userId === authUser.id);
  res.json({ payments: mine });
});

app.post('/api/payments/razorpay/create-order', async (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    return res.status(503).json({ error: 'Razorpay is not configured on the server yet.' });
  }

  const { itemType, itemId, couponCode, useWallet } = req.body || {};
  const calc = computeOrderAmount(authUser, itemType, String(itemId || ''), couponCode, Boolean(useWallet));
  if (!calc.ok) return res.status(400).json({ error: calc.error });

  if (calc.finalAmount <= 0) {
    const freeRecord = {
      id: `pay-${Date.now()}`,
      userId: authUser.id,
      userName: authUser.name,
      userEmail: authUser.email,
      method: 'wallet_or_coupon',
      itemType,
      itemId: String(itemId),
      itemTitle: calc.title,
      originalPrice: calc.originalPrice,
      couponCode: calc.appliedCoupon?.code || '',
      couponDiscount: calc.couponDiscount,
      walletUsed: calc.walletUsed,
      finalAmount: 0,
      status: 'pending',
      createdAt: formatToday()
    };
    db.payments = db.payments || [];
    db.payments.unshift(freeRecord);
    fulfillPaymentRecord(freeRecord);
    return res.json({ success: true, zeroPay: true, payment: freeRecord, user: sanitizeUser(authUser) });
  }

  try {
    const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader
      },
      body: JSON.stringify({
        amount: calc.finalAmount * 100, // paise
        currency: 'INR',
        receipt: `edu_${Date.now()}`.slice(0, 40),
        notes: { itemType, itemId: String(itemId), userId: authUser.id }
      })
    });
    if (!rzpRes.ok) {
      return res.status(502).json({ error: 'Could not initialize payment order with Razorpay.' });
    }
    const order: any = await rzpRes.json();

    const record = {
      id: `pay-${Date.now()}`,
      userId: authUser.id,
      userName: authUser.name,
      userEmail: authUser.email,
      method: 'razorpay',
      razorpayOrderId: order.id,
      itemType,
      itemId: String(itemId),
      itemTitle: calc.title,
      originalPrice: calc.originalPrice,
      couponCode: calc.appliedCoupon?.code || '',
      couponDiscount: calc.couponDiscount,
      walletUsed: calc.walletUsed,
      finalAmount: calc.finalAmount,
      status: 'pending',
      createdAt: formatToday()
    };
    db.payments = db.payments || [];
    db.payments.unshift(record);
    saveDb();

    res.json({
      success: true,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency || 'INR',
      keyId,
      paymentRecordId: record.id,
      title: calc.title
    });
  } catch {
    res.status(502).json({ error: 'Payment gateway unreachable. Try again or use Manual UPI.' });
  }
});

app.post('/api/payments/razorpay/verify', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keySecret) return res.status(503).json({ error: 'Payment verification unavailable.' });

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ error: 'Missing payment verification fields.' });
  }

  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(razorpay_signature), 'utf8');
  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    return res.status(400).json({ error: 'Invalid payment signature.' });
  }

  const record = (db.payments || []).find(
    p => p.razorpayOrderId === razorpay_order_id && p.userId === authUser.id
  );
  if (!record) return res.status(404).json({ error: 'Payment order not found.' });

  record.razorpayPaymentId = razorpay_payment_id;
  fulfillPaymentRecord(record);
  res.json({ success: true, payment: record, user: sanitizeUser(authUser) });
});

app.post('/api/payments/razorpay/webhook', (req: Request, res: Response) => {
  const whSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  const sig = String(req.headers['x-razorpay-signature'] || '');
  if (!whSecret || !sig) return res.status(400).json({ error: 'Webhook verification failed.' });

  const expected = crypto
    .createHmac('sha256', whSecret)
    .update(JSON.stringify(req.body || {}))
    .digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(sig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(400).json({ error: 'Invalid webhook signature.' });
  }

  if (req.body?.event === 'payment.captured') {
    const entity = req.body?.payload?.payment?.entity;
    const orderId = entity?.order_id;
    const record = (db.payments || []).find(p => p.razorpayOrderId === orderId);
    if (record) {
      record.razorpayPaymentId = entity.id;
      fulfillPaymentRecord(record);
    }
  }
  res.json({ status: 'ok' });
});

app.post('/api/payments/upi/submit', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const { itemType, itemId, utrRef, couponCode, useWallet } = req.body || {};

  // Strict separation: Platform Plans must go through Razorpay, not Teacher UPI/QR
  if (itemType === 'plan') {
    return res.status(400).json({ error: 'Platform plans must be paid via Razorpay.' });
  }

  const cleanUtr = String(utrRef || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (cleanUtr.length < 6 || cleanUtr.length > 30) {
    return res.status(400).json({ error: 'Enter a valid 6–30 character UPI UTR / Reference number.' });
  }

  db.payments = db.payments || [];
  if (db.payments.some(p => p.utrRef && String(p.utrRef).toUpperCase() === cleanUtr)) {
    return res.status(409).json({ error: 'This UTR reference number has already been submitted.' });
  }

  const calc = computeOrderAmount(authUser, itemType, String(itemId || ''), couponCode, Boolean(useWallet));
  if (!calc.ok) return res.status(400).json({ error: calc.error });

  let teacherId = '';
  let teacherName = 'Instructor';
  if (itemType === 'course') {
    const course = (db.courses || []).find(c => c.id === itemId);
    if (course) {
      teacherId = course.teacherId;
      teacherName = course.teacherName || 'Instructor';
    }
  } else if (itemType === 'fee') {
    const inst = (db.fees?.installments || []).find((i: any) => i.id === itemId);
    if (inst?.teacherId) {
      teacherId = inst.teacherId;
      teacherName = inst.teacherName || 'Instructor';
    } else {
      const activeClsId = getUserActiveClassroomId(authUser.id);
      const cls = activeClsId ? db.classrooms.find(c => c.id === activeClsId) : null;
      if (cls) {
        teacherId = cls.ownerId;
        teacherName = cls.teacherName || 'Instructor';
      }
    }
    if (inst && inst.status !== 'paid') {
      inst.status = 'pending_approval';
      inst.paymentMethod = 'teacher_upi_qr';
    }
  }

  const is12DigitNumeric = /^\d{12}$/.test(cleanUtr);
  const isAlnumRef = /^[A-Z0-9-]{8,22}$/.test(cleanUtr);
  const verificationScore = is12DigitNumeric ? 95 : isAlnumRef ? 72 : 45;
  const verificationStatus: 'looks_valid' | 'needs_review' = is12DigitNumeric ? 'looks_valid' : 'needs_review';
  const verificationNote = is12DigitNumeric
    ? 'Valid unique 12-digit UTR — ready for quick bank check & 1-tap approval.'
    : isAlnumRef
      ? 'Non-standard reference format — please double-check UTR in your UPI app before approving.'
      : 'Unusual UTR format — verify carefully before approving.';

  const record = {
    id: `upi-${Date.now()}`,
    userId: authUser.id,
    userName: authUser.name,
    userEmail: authUser.email,
    teacherId,
    teacherName,
    method: 'teacher_upi_qr',
    utrRef: cleanUtr,
    verificationStatus,
    verificationScore,
    verificationNote,
    itemType,
    itemId: String(itemId),
    itemTitle: calc.title,
    originalPrice: calc.originalPrice,
    couponCode: calc.appliedCoupon?.code || '',
    couponDiscount: calc.couponDiscount,
    walletUsed: calc.walletUsed,
    finalAmount: calc.finalAmount,
    status: 'pending_approval',
    createdAt: formatToday()
  };
  db.payments.unshift(record);
  if (teacherId) {
    sendDirectNotification(
      teacherId,
      'New Student Payment (UTR Submitted)',
      `${authUser.name} paid ₹${calc.finalAmount} for "${calc.title}" (UTR: ${cleanUtr}). Smart Check: ${verificationScore}% (${verificationStatus === 'looks_valid' ? 'Ready for approval' : 'Needs review'}).`,
      authUser.name,
      'Student'
    );
  }
  saveDb();
  res.json({
    success: true,
    message: `Payment sent to ${teacherName}! It will unlock right after your teacher verifies the UTR.`,
    payment: record
  });
});

// Teacher's Own UPI ID + QR Code Management & Student Payment Approvals
const qrUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

function getServerMasterKey(): string {
  const key =
    process.env.PAYMENT_MASTER_KEY?.trim() ||
    process.env.JWT_SECRET?.trim() ||
    process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!key) {
    throw new Error('Server encryption key is not configured. Set PAYMENT_MASTER_KEY in .env.');
  }
  return key;
}

app.get('/api/teacher/payment-settings', requireTeacher, (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const tp = authUser.paymentProfile || { upiId: '', payeeName: authUser.name };
  const rzpId = tp.razorpayKeyId || '';
  const rzpConnected = Boolean(rzpId && tp.razorpayKeySecretEnc);
  res.json({
    upiId: tp.upiId || '',
    payeeName: tp.payeeName || authUser.name,
    merchantCode: tp.merchantCode || '',
    razorpayConnected: rzpConnected,
    razorpayKeyIdPreview: rzpId ? `${rzpId.slice(0, 10)}••••${rzpId.slice(-4)}` : '',
    usePlatformGateway: tp.usePlatformGateway !== false,
    platformGatewayAvailable: Boolean(process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim()),
    platformCommissionPct: Math.max(0, Math.min(50, Number(db.paymentSettings?.platformCommissionPct ?? 2))),
    qrUrl: tp.qrCodeFileId ? `/api/teachers/${encodeURIComponent(authUser.id)}/qr?v=${encodeURIComponent(tp.qrCodeFileId)}` : ''
  });
});

app.post('/api/teacher/payment-settings', requireTeacher, (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  qrUpload.single('qrImage')(req, res, (err: any) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'QR image upload failed (max 5 MB).' });
    }
    const upiId = String(req.body?.upiId ?? authUser.paymentProfile?.upiId ?? '').trim();
    if (upiId && !isValidUpiId(upiId)) {
      return res.status(400).json({ error: 'Please enter a valid UPI ID (e.g. yourname@okicici).' });
    }
    const payeeName = String(req.body?.payeeName ?? authUser.paymentProfile?.payeeName ?? authUser.name).trim();
    const rawMc = String(req.body?.merchantCode ?? authUser.paymentProfile?.merchantCode ?? '').replace(/\D/g, '').slice(0, 4);
    const merchantCode = rawMc.length === 4 ? rawMc : '';
    let qrCodeFileId = authUser.paymentProfile?.qrCodeFileId;

    let razorpayKeyId = authUser.paymentProfile?.razorpayKeyId || '';
    let razorpayKeySecretEnc = authUser.paymentProfile?.razorpayKeySecretEnc || '';
    const clearGateway = String(req.body?.clearRazorpay || '') === 'true';
    const incomingKeyId = String(req.body?.razorpayKeyId || '').trim();
    const incomingKeySecret = String(req.body?.razorpayKeySecret || '').trim();

    if (clearGateway) {
      razorpayKeyId = '';
      razorpayKeySecretEnc = '';
    } else if (incomingKeyId || incomingKeySecret) {
      if (!/^rzp_(test|live)_[a-zA-Z0-9]{8,}$/.test(incomingKeyId)) {
        return res.status(400).json({ error: 'Enter a valid Key ID starting with rzp_test_ or rzp_live_.' });
      }
      if (!incomingKeySecret || incomingKeySecret.length < 12) {
        return res.status(400).json({ error: 'Enter a valid Key Secret to connect automatic checkout.' });
      }
      razorpayKeyId = incomingKeyId;
      razorpayKeySecretEnc = encryptSecret(incomingKeySecret, getServerMasterKey());
    }

    if (req.file) {
      const mime = (req.file.mimetype || '').toLowerCase();
      const allowedMimeExt: Record<string, string> = {
        'image/png': '.png',
        'image/jpeg': '.jpg',
        'image/jpg': '.jpg',
        'image/webp': '.webp'
      };
      const ext = allowedMimeExt[mime];
      if (!ext) {
        return res.status(400).json({ error: 'QR code must be a PNG, JPG, or WEBP image (SVG not allowed).' });
      }
      const newFile = `qr-${crypto.randomBytes(10).toString('hex')}${ext}`;
      fs.writeFileSync(path.join(UPLOADS_DIR, newFile), req.file.buffer);
      if (qrCodeFileId) {
        try { fs.unlinkSync(path.join(UPLOADS_DIR, path.basename(qrCodeFileId))); } catch { }
      }
      qrCodeFileId = newFile;
    }

    authUser.paymentProfile = { upiId, payeeName, qrCodeFileId, merchantCode };
    const usePlatformGateway =
      req.body?.usePlatformGateway === undefined
        ? authUser.paymentProfile?.usePlatformGateway !== false
        : String(req.body.usePlatformGateway) !== 'false';

    authUser.paymentProfile = {
      upiId,
      payeeName,
      qrCodeFileId,
      merchantCode,
      razorpayKeyId,
      razorpayKeySecretEnc,
      usePlatformGateway
    };
    saveDb();
    const rzpConnected = Boolean(razorpayKeyId && razorpayKeySecretEnc);
    res.json({
      success: true,
      upiId,
      payeeName,
      merchantCode,
      usePlatformGateway,
      razorpayConnected: rzpConnected,
      razorpayKeyIdPreview: razorpayKeyId ? `${razorpayKeyId.slice(0, 10)}••••${razorpayKeyId.slice(-4)}` : '',
      qrUrl: qrCodeFileId ? `/api/teachers/${encodeURIComponent(authUser.id)}/qr?v=${encodeURIComponent(qrCodeFileId)}` : ''
    });
  });
});

// Automatic Course/Fee Checkout: uses Teacher's own Razorpay if connected,
// OR falls back seamlessly to Platform Owner's Razorpay with Teacher Payout Ledger!
app.post('/api/teacher-gateway/order', async (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const { itemType, itemId } = req.body || {};
  if (itemType !== 'course' && itemType !== 'fee') {
    return res.status(400).json({ error: 'Use platform plan checkout for subscriptions.' });
  }

  let teacher: StoredUser | undefined;
  let itemTitle = 'Course Payment';
  let amountINR = 0;

  if (itemType === 'course') {
    const course = (db.courses || []).find(c => c.id === String(itemId));
    if (!course) return res.status(404).json({ error: 'Course not found.' });
    teacher = db.users.find(u => u.id === course.teacherId);
    itemTitle = course.title;
    amountINR = Number(course.priceINR || 0);
  } else {
    const activeClsId = getUserActiveClassroomId(authUser.id);
    const cls = activeClsId ? db.classrooms.find(c => c.id === activeClsId) : null;
    if (cls) teacher = db.users.find(u => u.id === cls.ownerId);
    const inst = (db.fees?.installments || []).find((i: any) => i.id === String(itemId));
    if (inst) {
      itemTitle = inst.title || 'Class Fee';
      amountINR = Number(inst.amount || 0);
    }
  }

  if (!teacher) {
    return res.status(404).json({ error: 'Instructor not found.' });
  }
  if (amountINR <= 0) {
    return res.status(400).json({ error: 'Invalid payment amount.' });
  }

  const tp = teacher.paymentProfile;
  const hasTeacherGateway = Boolean(tp?.razorpayKeyId && tp?.razorpayKeySecretEnc);
  const teacherEnabledPlatform = tp?.usePlatformGateway !== false;
  const platformKeyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const platformKeySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  const hasPlatformGateway = Boolean(platformKeyId && platformKeySecret) && teacherEnabledPlatform;

  if (!hasTeacherGateway && !hasPlatformGateway) {
    return res.status(400).json({ error: 'Online gateway is not configured yet. Please pay via Teacher UPI / QR Code.' });
  }

  const gatewayUsed: 'teacher' | 'platform' = hasTeacherGateway ? 'teacher' : 'platform';
  const activeKeyId = gatewayUsed === 'teacher' ? tp!.razorpayKeyId! : platformKeyId;
  let activeKeySecret = '';
  try {
    activeKeySecret =
      gatewayUsed === 'teacher'
        ? decryptSecret(tp!.razorpayKeySecretEnc!, getServerMasterKey())
        : platformKeySecret;
  } catch {
    return res.status(500).json({ error: 'Could not read gateway credentials on server.' });
  }

  try {
    const receipt = `${gatewayUsed === 'teacher' ? 'tch' : 'plt'}_${Date.now()}_${authUser.id.slice(-4)}`;
    const order = await createRazorpayOrderApi(
      amountINR,
      receipt,
      { itemType, itemId: String(itemId), studentId: authUser.id, teacherId: teacher.id, gatewayUsed },
      { keyId: activeKeyId, keySecret: activeKeySecret }
    );

    const record = {
      id: `pay-tg-${Date.now()}`,
      userId: authUser.id,
      userName: authUser.name,
      userEmail: authUser.email,
      teacherId: teacher.id,
      teacherName: teacher.name,
      method: gatewayUsed === 'teacher' ? 'teacher_razorpay' : 'platform_razorpay_for_teacher',
      gatewayUsed,
      razorpayOrderId: order.id,
      itemType,
      itemId: String(itemId),
      itemTitle,
      originalPrice: amountINR,
      finalAmount: amountINR,
      status: 'pending',
      createdAt: formatToday()
    };
    db.payments = db.payments || [];
    db.payments.unshift(record);
    saveDb();

    res.json({
      success: true,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: activeKeyId,
      gatewayUsed,
      itemTitle,
      teacherName: tp?.payeeName || teacher.name
    });
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Could not initiate automatic payment gateway order.' });
  }
});

app.post('/api/teacher-gateway/verify', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  const record = (db.payments || []).find(
    p => p.razorpayOrderId === String(razorpay_order_id) && p.userId === authUser.id
  );
  if (!record) return res.status(404).json({ error: 'Payment order not found.' });

  const teacher = db.users.find(u => u.id === record.teacherId);
  const usePlatform = record.gatewayUsed === 'platform';

  let keySecret = '';
  try {
    if (usePlatform) {
      keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
    } else if (teacher?.paymentProfile?.razorpayKeySecretEnc) {
      keySecret = decryptSecret(teacher.paymentProfile.razorpayKeySecretEnc, getServerMasterKey());
    }
  } catch {
    return res.status(500).json({ error: 'Could not verify payment credentials on server.' });
  }
  if (!keySecret) {
    return res.status(400).json({ error: 'Gateway credentials unavailable for verification.' });
  }

  const valid = verifyRazorpaySignature(
    String(razorpay_order_id),
    String(razorpay_payment_id),
    String(razorpay_signature),
    keySecret
  );
  if (!valid) {
    return res.status(400).json({ error: 'Payment signature verification failed.' });
  }

  record.razorpayPaymentId = String(razorpay_payment_id);
  fulfillPaymentRecord(record);

  // Record in Platform -> Teacher Payout Ledger when collected via Platform Owner's gateway
  if (usePlatform && teacher) {
    const commPct = Math.max(0, Math.min(50, Number(db.paymentSettings?.platformCommissionPct ?? 2)));
    const gross = Number(record.finalAmount || 0);
    const commissionINR = Math.round((gross * commPct) / 100);
    const netPayoutINR = Math.max(0, gross - commissionINR);
    db.teacherPayouts = db.teacherPayouts || [];
    db.teacherPayouts.unshift({
      id: `po-${Date.now()}`,
      paymentId: record.id,
      teacherId: teacher.id,
      teacherName: teacher.name,
      teacherUpiId: teacher.paymentProfile?.upiId || '',
      studentName: authUser.name,
      itemTitle: record.itemTitle,
      grossINR: gross,
      commissionPct: commPct,
      commissionINR,
      netPayoutINR,
      status: 'pending',
      createdAt: formatToday()
    });
  }

  const idInfo = record.enrollmentId ? ` Student Course ID: ${record.enrollmentId}.` : '';
  sendDirectNotification(
    authUser.id,
    'Payment Approved!',
    `Your payment of ₹${record.finalAmount} for "${record.itemTitle}" succeeded automatically!${idInfo}`,
    teacher?.name || 'Instructor',
    'Teacher'
  );
  if (teacher) {
    sendDirectNotification(
      teacher.id,
      usePlatform ? 'Course Sale (Payout Added)!' : 'Automatic Payment Received!',
      `${authUser.name} paid ₹${record.finalAmount} for "${record.itemTitle}". Course unlocked automatically.${idInfo}`,
      authUser.name,
      'Student'
    );
  }
  saveDb();

  res.json({
    success: true,
    enrollmentId: record.enrollmentId || '',
    payment: record
  });
});

app.get('/api/teachers/:teacherId/qr', (req: Request, res: Response) => {
  const teacherId = String(req.params.teacherId);
  const teacher = db.users.find(u => u.id === teacherId);
  const qrFile = teacher?.paymentProfile?.qrCodeFileId;
  if (!qrFile) return res.status(404).json({ error: 'QR code not uploaded.' });
  const safeName = path.basename(qrFile);
  const fullPath = path.join(UPLOADS_DIR, safeName);
  if (!fs.existsSync(fullPath)) return res.status(404).json({ error: 'QR file missing.' });
  res.setHeader('Content-Disposition', 'inline');
  res.sendFile(fullPath);
});

app.get('/api/teacher/payments', requireTeacher, (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const mine = (db.payments || []).filter(
    p =>
      p.teacherId === authUser.id &&
      (p.method === 'teacher_upi_qr' || p.method === 'teacher_razorpay' || p.method === 'platform_razorpay_for_teacher')
  );
  const myPayouts = (db.teacherPayouts || []).filter(po => po.teacherId === authUser.id);
  const pendingPayoutINR = myPayouts
    .filter(po => po.status === 'pending')
    .reduce((sum, po) => sum + Number(po.netPayoutINR || 0), 0);
  const settledPayoutINR = myPayouts
    .filter(po => po.status === 'settled')
    .reduce((sum, po) => sum + Number(po.netPayoutINR || 0), 0);
  const pendingCount = mine.filter(p => p.status === 'pending_approval').length;
  res.json({ payments: mine, pendingCount, pendingPayoutINR, settledPayoutINR, payouts: myPayouts });
});

app.post('/api/teacher/payments/:id/approve', requireTeacher, (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const id = String(req.params.id);
  const record = (db.payments || []).find(p => p.id === id && p.teacherId === authUser.id);
  if (!record) return res.status(404).json({ error: 'Payment not found.' });
  fulfillPaymentRecord(record);
  const idInfo = record.enrollmentId ? ` Student Course ID: ${record.enrollmentId}.` : '';
  sendDirectNotification(
    record.userId,
    'Payment Approved!',
    `Your payment of ₹${record.finalAmount} for "${record.itemTitle}" (UTR: ${record.utrRef}) was approved by ${authUser.name}.${idInfo} The course is now unlocked on your dashboard.`,
    authUser.name,
    'Teacher'
  );
  saveDb();
  res.json({ success: true, payment: record, enrollmentId: record.enrollmentId || '' });
});

app.post('/api/teacher/payments/:id/reject', requireTeacher, (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  const id = String(req.params.id);
  const record = (db.payments || []).find(p => p.id === id && p.teacherId === authUser.id);
  if (!record) return res.status(404).json({ error: 'Payment not found.' });
  if (record.status === 'paid') return res.status(400).json({ error: 'Cannot reject a completed payment.' });
  record.status = 'rejected';
  record.rejectReason = String(req.body?.reason || 'Rejected by teacher').trim().slice(0, 200);
  sendDirectNotification(
    record.userId,
    'Payment Rejected',
    `Your payment of ₹${record.finalAmount} for "${record.itemTitle}" (UTR: ${record.utrRef}) was rejected: ${record.rejectReason}.`,
    authUser.name,
    'Teacher'
  );
  saveDb();
  res.json({ success: true, payment: record });
});

// Owner Payout Ledger (Platform Gateway -> Teachers)
app.post('/api/owner/app-links', requireOwner, (req: Request, res: Response) => {
  const isSafeHttpUrl = (val: unknown): string | null => {
    const clean = String(val || '').trim();
    if (!clean) return '';
    try {
      const parsed = new URL(clean);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
      return parsed.toString();
    } catch {
      return null;
    }
  };

  const playStoreUrl = isSafeHttpUrl(req.body?.playStoreUrl);
  const apkDownloadUrl = isSafeHttpUrl(req.body?.apkDownloadUrl);
  if (playStoreUrl === null || apkDownloadUrl === null) {
    return res.status(400).json({ error: 'App links must start with https:// or http://' });
  }
  db.appLinks = { playStoreUrl, apkDownloadUrl };
  saveDb();
  res.json({ success: true, appLinks: db.appLinks });
});
app.get('/api/owner/payouts', requireOwner, (_req: Request, res: Response) => {
  const payouts = db.teacherPayouts || [];
  const pendingTotal = payouts
    .filter(p => p.status === 'pending')
    .reduce((sum, p) => sum + Number(p.netPayoutINR || 0), 0);
  res.json({
    payouts,
    pendingTotal,
    platformCommissionPct: Number(db.paymentSettings?.platformCommissionPct ?? 2)
  });
});

app.post('/api/owner/payouts/commission', requireOwner, (req: Request, res: Response) => {
  const pct = Math.max(0, Math.min(50, Math.round(Number(req.body?.commissionPct) || 0)));
  const current = getPaymentSettings();
  db.paymentSettings = {
    ...current,
    platformCommissionPct: pct
  };
  saveDb();
  res.json({ success: true, platformCommissionPct: pct });
});

app.post('/api/owner/payouts/:id/mark-paid', requireOwner, (req: Request, res: Response) => {
  const id = String(req.params.id);
  const payout = (db.teacherPayouts || []).find(p => p.id === id);
  if (!payout) return res.status(404).json({ error: 'Payout record not found.' });
  if (payout.status === 'settled') {
    return res.status(409).json({ error: 'This payout has already been marked as settled.' });
  }
  payout.status = 'settled';
  payout.settledAt = formatToday();
  payout.settlementRef = String(req.body?.settlementRef || '').trim().slice(0, 80);
  sendDirectNotification(
    payout.teacherId,
    'Payout Settled!',
    `₹${payout.netPayoutINR} for "${payout.itemTitle}" has been settled by the platform${payout.settlementRef ? ` (Ref: ${payout.settlementRef})` : ''}.`,
    'Platform Admin',
    'Owner'
  );
  saveDb();
  res.json({ success: true, payout });
});

// Owner Payment Management & Approval
app.get('/api/owner/payments', requireOwner, (_req: Request, res: Response) => {
  res.json({
    payments: db.payments || [],
    settings: getPaymentSettings(),
    razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim())
  });
});

app.patch('/api/owner/payment-settings', requireOwner, (req: Request, res: Response) => {
  const { upiId, payeeName, manualUpiEnabled } = req.body || {};
  db.paymentSettings = {
    upiId: typeof upiId === 'string' ? upiId.trim() : getPaymentSettings().upiId,
    payeeName: typeof payeeName === 'string' && payeeName.trim() ? payeeName.trim() : 'Educare',
    manualUpiEnabled: typeof manualUpiEnabled === 'boolean' ? manualUpiEnabled : getPaymentSettings().manualUpiEnabled
  };
  saveDb();
  res.json({ success: true, settings: db.paymentSettings });
});

app.post('/api/owner/payments/:id/approve', requireOwner, (req: Request, res: Response) => {
  const id = String(req.params.id);
  const record = (db.payments || []).find(p => p.id === id);
  if (!record) return res.status(404).json({ error: 'Payment not found.' });
  fulfillPaymentRecord(record);
  res.json({ success: true, payment: record });
});

app.post('/api/owner/payments/:id/reject', requireOwner, (req: Request, res: Response) => {
  const id = String(req.params.id);
  const record = (db.payments || []).find(p => p.id === id);
  if (!record) return res.status(404).json({ error: 'Payment not found.' });
  if (record.status === 'paid') {
    return res.status(400).json({ error: 'Cannot reject an already completed payment.' });
  }
  record.status = 'rejected';
  record.rejectReason = String(req.body?.reason || 'Rejected by admin').trim().slice(0, 200);
  saveDb();
  res.json({ success: true, payment: record });
});

// 14. Cache Management (Redis + Fallback Stats)
app.get('/api/cache/stats', requireTeacher, (_req: Request, res: Response) => {
  res.json({ success: true, cache: cacheManager.getStats() });
});

app.post('/api/cache/clean', (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  if (authUser.role !== 'Owner') {
    return res.status(403).json({ error: 'Owner access required' });
  }
  const removed = cacheManager.cleanExpired();
  res.json({ success: true, removed, cache: cacheManager.getStats() });
});

app.post('/api/cache/flush', async (req: Request, res: Response) => {
  const authUser = (req as any).user as StoredUser;
  if (authUser.role !== 'Owner') {
    return res.status(403).json({ error: 'Owner access required' });
  }
  await cacheManager.flushAll();
  res.json({ success: true, cache: cacheManager.getStats() });
});

// Serve static production build if present
const distPath = path.join(__dirname, '..', 'dist');
app.use(express.static(distPath));

app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.path.startsWith('/api')) return next();
  if (fs.existsSync(path.join(distPath, 'index.html'))) {
    res.sendFile(path.join(distPath, 'index.html'));
  } else {
    next();
  }
});

void cacheManager.init().then(() => {
  cacheManager.startAutoCleaner(60_000);
  app.listen(PORT, () => {
    console.log(`🚀 Educare API Backend running at http://localhost:${PORT}`);
  });
});
