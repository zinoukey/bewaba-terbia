import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import dotenv from 'dotenv';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  SEED_ARTICLES,
  SEED_CATEGORIES,
  SEED_COURSES,
  SEED_DIGITAL_ASSETS,
  SEED_EXAMS,
  SEED_LESSONS,
  SEED_PRODUCTS,
  SEED_PROMOTIONS,
  SEED_QUESTIONS,
  SEED_QUESTION_KEYS,
  SEED_SITE_SETTINGS,
} from './src/data/seed-catalog.ts';
import { verifyDigitalAssetEntitlement } from './src/lib/entitlement.ts';
import { normalizeAdminPermissions } from './src/lib/admin-tools.ts';
import { calculateTrustedOrderTotals, computeAvailability } from './src/lib/pricing.ts';
import {
  isValidDocumentId,
  normalizeAlgerianPhone,
  validateCheckoutInput,
  type CheckoutInput,
} from './src/lib/validation.ts';
import type {
  AdminUser,
  Article,
  Category,
  Course,
  DigitalAsset,
  Exam,
  Lesson,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  Promotion,
  Question,
  QuestionKey,
  SiteSettings,
} from './src/types/domain.ts';

dotenv.config();

const ROOT_DIR = process.cwd();
const STORAGE_DIR = path.join(ROOT_DIR, 'storage');
const ASSETS_DIR = path.join(STORAGE_DIR, 'digital-assets');
const LEDGER_PATH = path.join(STORAGE_DIR, 'server-ledger.json');
const QUESTION_KEYS_PATH = path.join(STORAGE_DIR, 'question-keys.json');
const ASSETS_META_PATH = path.join(STORAGE_DIR, 'digital-assets-meta.json');

const ALLOWED_ASSET_EXTENSIONS = new Set(['.pdf', '.txt', '.md', '.doc', '.docx', '.epub', '.zip', '.csv']);
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

fs.mkdirSync(ASSETS_DIR, { recursive: true });

const firebaseConfig = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'firebase-applet-config.json'), 'utf8'),
) as {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
};

const BOOTSTRAPPED_ADMIN_EMAIL = 'halimmz5@gmail.com';
const ORDER_TOKEN_SECRET =
  process.env.ORDER_TOKEN_SECRET ||
  crypto.createHash('sha256').update(`${firebaseConfig.projectId}:bewaba-tarbia-hmac`).digest('hex');

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

interface ContactMessageRecord {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  subject: string;
  message: string;
  createdAt: string;
}

interface ServerLedger {
  orders: Record<string, Order>;
  idempotency: Record<string, string>;
  reservedStock: Record<string, number>;
  syncedOrderIds: Record<string, boolean>;
  contactMessages: ContactMessageRecord[];
  downloadCounts: Record<string, number>;
}

function loadLedger(): ServerLedger {
  try {
    if (fs.existsSync(LEDGER_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LEDGER_PATH, 'utf8')) as Partial<ServerLedger>;
      return {
        orders: parsed.orders ?? {},
        idempotency: parsed.idempotency ?? {},
        reservedStock: parsed.reservedStock ?? {},
        syncedOrderIds: parsed.syncedOrderIds ?? {},
        contactMessages: parsed.contactMessages ?? [],
        downloadCounts: parsed.downloadCounts ?? {},
      };
    }
  } catch (err) {
    console.error('Failed to read server ledger:', err);
  }
  return {
    orders: {},
    idempotency: {},
    reservedStock: {},
    syncedOrderIds: {},
    contactMessages: [],
    downloadCounts: {},
  };
}

function saveLedger(ledger: ServerLedger): void {
  const tmpPath = `${LEDGER_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(ledger, null, 2), 'utf8');
  fs.renameSync(tmpPath, LEDGER_PATH);
}

function loadQuestionKeys(): Record<string, QuestionKey> {
  const map: Record<string, QuestionKey> = {};
  for (const k of SEED_QUESTION_KEYS) {
    map[k.questionId] = k;
  }
  try {
    if (fs.existsSync(QUESTION_KEYS_PATH)) {
      const stored = JSON.parse(fs.readFileSync(QUESTION_KEYS_PATH, 'utf8')) as Record<string, QuestionKey>;
      Object.assign(map, stored);
    }
  } catch (err) {
    console.error('Failed to read question keys:', err);
  }
  return map;
}

function saveQuestionKeys(keys: Record<string, QuestionKey>): void {
  const tmpPath = `${QUESTION_KEYS_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(keys, null, 2), 'utf8');
  fs.renameSync(tmpPath, QUESTION_KEYS_PATH);
}

interface AssetRegistry {
  assets: Record<string, DigitalAsset>;
  deletedIds: Record<string, boolean>;
}

function loadAssetRegistry(): AssetRegistry {
  try {
    if (fs.existsSync(ASSETS_META_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(ASSETS_META_PATH, 'utf8')) as Partial<AssetRegistry>;
      return {
        assets: parsed.assets ?? {},
        deletedIds: parsed.deletedIds ?? {},
      };
    }
  } catch (err) {
    console.error('Failed to read digital assets registry:', err);
  }
  return { assets: {}, deletedIds: {} };
}

function saveAssetRegistry(registry: AssetRegistry): void {
  const tmpPath = `${ASSETS_META_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(registry, null, 2), 'utf8');
  fs.renameSync(tmpPath, ASSETS_META_PATH);
}

function signOrderToken(orderReference: string): string {
  return crypto
    .createHmac('sha256', ORDER_TOKEN_SECRET)
    .update(orderReference)
    .digest('hex')
    .slice(0, 24);
}

// Firestore REST Helpers (works with public reads & authenticated admin bearer tokens)
const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${dbId}/documents`;

function decodeFirestoreValue(val: Record<string, unknown>): unknown {
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = (val.arrayValue as { values?: Array<Record<string, unknown>> }).values ?? [];
    return arr.map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const fields = (val.mapValue as { fields?: Record<string, Record<string, unknown>> }).fields ?? {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreDoc<T>(docObj: { name: string; fields?: Record<string, Record<string, unknown>> }): T & { id: string } {
  const parts = docObj.name.split('/');
  const id = parts[parts.length - 1];
  const decoded: Record<string, unknown> = { id };
  if (docObj.fields) {
    for (const [k, v] of Object.entries(docObj.fields)) {
      decoded[k] = decodeFirestoreValue(v);
    }
  }
  return decoded as T & { id: string };
}

async function runFirestoreQuery<T>(
  collectionId: string,
  whereField?: string,
  whereValue?: unknown,
  bearerToken?: string,
): Promise<Array<T & { id: string }>> {
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${dbId}/documents:runQuery`;
  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId }],
    limit: 500,
  };
  if (whereField !== undefined) {
    const valueObj =
      typeof whereValue === 'boolean'
        ? { booleanValue: whereValue }
        : { stringValue: String(whereValue) };
    structuredQuery.where = {
      fieldFilter: {
        field: { fieldPath: whereField },
        op: 'EQUAL',
        value: valueObj,
      },
    };
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ structuredQuery }),
  });

  if (!res.ok) {
    throw new Error(`Firestore query failed (${collectionId}): ${res.status}`);
  }

  const rows = (await res.json()) as Array<{ document?: { name: string; fields?: Record<string, Record<string, unknown>> } }>;
  return rows
    .filter((r) => Boolean(r.document))
    .map((r) => decodeFirestoreDoc<T>(r.document!));
}

async function getFirestoreDoc<T>(collectionId: string, docId: string, bearerToken?: string): Promise<(T & { id: string }) | null> {
  const headers: Record<string, string> = {};
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }
  const res = await fetch(`${FIRESTORE_BASE}/${collectionId}/${docId}`, { headers });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore getDoc failed (${collectionId}/${docId}): ${res.status}`);
  const docObj = (await res.json()) as { name: string; fields?: Record<string, Record<string, unknown>> };
  return decodeFirestoreDoc<T>(docObj);
}

// Simple sliding-window rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.path}:${req.ip || 'unknown'}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'تم تجاوز الحد المسموح من الطلبات مؤقتاً. يرجى المحاولة بعد قليل.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

interface AdminIdentity {
  uid: string;
  email: string;
  token: string;
  role: AdminUser['role'];
  permissions: string[];
}

interface AdminRequest extends Request {
  adminUser?: AdminIdentity;
}

async function verifyAdminBearer(authHeader?: string): Promise<{
  ok: true;
  admin: AdminIdentity;
} | {
  ok: false;
  status: 401 | 403;
  error: string;
}> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'غير مصرح: يرجى تسجيل الدخول بحساب المسؤول.' };
  }

  const idToken = authHeader.slice(7).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!decoded.email_verified) {
      return { ok: false, status: 403, error: 'البريد الإلكتروني غير موثق.' };
    }
    const email = (decoded.email ?? '').toLowerCase();
    const isBootstrapped = email === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
    let authorized = isBootstrapped;
    let role: AdminUser['role'] = isBootstrapped ? 'super_admin' : 'editor';
    let permissions: string[] = isBootstrapped ? ['*'] : [];

    if (!authorized) {
      try {
        const adminDoc = await getFirestoreDoc<{
          isActive?: boolean;
          role?: AdminUser['role'];
          permissions?: string[];
        }>('adminUsers', decoded.uid, idToken);
        authorized = Boolean(adminDoc?.isActive);
        if (authorized && adminDoc) {
          role =
            adminDoc.role === 'super_admin' || adminDoc.role === 'order_manager'
              ? adminDoc.role
              : 'editor';
          permissions = normalizeAdminPermissions(role, adminDoc.permissions);
        }
      } catch {
        authorized = false;
      }
    }

    if (!authorized) {
      return { ok: false, status: 403, error: 'هذا الحساب لا يملك صلاحيات الإدارة.' };
    }

    return { ok: true, admin: { uid: decoded.uid, email, token: idToken, role, permissions } };
  } catch (err) {
    console.warn('[auth] Admin token verification failed:', err instanceof Error ? err.message : String(err));
    return { ok: false, status: 401, error: 'جلسة الدخول غير صالحة أو منتهية الصلاحية.' };
  }
}

async function requireAdmin(req: AdminRequest, res: Response, next: NextFunction) {
  const verified = await verifyAdminBearer(req.headers.authorization);
  if (verified.ok === false) {
    res.status(verified.status).json({ error: verified.error });
    return;
  }
  req.adminUser = verified.admin;
  next();
}

async function fetchPublicCatalogSnapshot() {
  const ledger = loadLedger();
  let categories: Category[] = [];
  let products: Product[] = [];
  let promotions: Promotion[] = [];
  let siteSettings: SiteSettings = SEED_SITE_SETTINGS;
  let freeAssets: DigitalAsset[] = [];
  let exams: Exam[] = [];
  let questions: Question[] = [];
  let courses: Course[] = [];
  let lessons: Lesson[] = [];
  let articles: Article[] = [];
  let isFirestoreSeeded = false;

  try {
    const [
      fsSettings,
      fsCategories,
      fsProducts,
      fsPromotions,
      fsFreeAssets,
      fsExams,
      fsQuestions,
      fsCourses,
      fsLessons,
      fsArticles,
    ] = await Promise.all([
      getFirestoreDoc<SiteSettings>('siteSettings', 'main').catch(() => null),
      runFirestoreQuery<Category>('categories', 'isActive', true).catch(() => []),
      runFirestoreQuery<Product>('products', 'isPublished', true).catch(() => []),
      runFirestoreQuery<Promotion>('promotions', 'active', true).catch(() => []),
      runFirestoreQuery<DigitalAsset>('digitalAssets', 'accessPolicy', 'free').catch(() => []),
      runFirestoreQuery<Exam>('exams', 'isPublished', true).catch(() => []),
      runFirestoreQuery<Question>('questions', 'isPublished', true).catch(() => []),
      runFirestoreQuery<Course>('courses', 'publicationStatus', 'published').catch(() => []),
      runFirestoreQuery<Lesson>('lessons', 'isPublished', true).catch(() => []),
      runFirestoreQuery<Article>('articles', 'publicationStatus', 'published').catch(() => []),
    ]);

    if (fsSettings) {
      siteSettings = fsSettings;
      isFirestoreSeeded = true;
    }
    if (fsProducts.length > 0) {
      isFirestoreSeeded = true;
    }

    categories = fsCategories.length > 0 ? fsCategories : SEED_CATEGORIES;
    products = fsProducts.length > 0 ? fsProducts : SEED_PRODUCTS;
    promotions = fsPromotions.length > 0 ? fsPromotions : SEED_PROMOTIONS;
    freeAssets = fsFreeAssets.length > 0 ? fsFreeAssets.filter((a) => a.active) : SEED_DIGITAL_ASSETS.filter((a) => a.accessPolicy === 'free');
    exams = fsExams.length > 0 ? fsExams : SEED_EXAMS;
    questions = fsQuestions.length > 0 ? fsQuestions : SEED_QUESTIONS;
    courses = fsCourses.length > 0 ? fsCourses : SEED_COURSES;
    lessons = fsLessons.length > 0 ? fsLessons : SEED_LESSONS;
    articles = fsArticles.length > 0 ? fsArticles : SEED_ARTICLES;
  } catch {
    categories = SEED_CATEGORIES;
    products = SEED_PRODUCTS;
    promotions = SEED_PROMOTIONS;
    freeAssets = SEED_DIGITAL_ASSETS.filter((a) => a.accessPolicy === 'free');
    exams = SEED_EXAMS;
    questions = SEED_QUESTIONS;
    courses = SEED_COURSES;
    lessons = SEED_LESSONS;
    articles = SEED_ARTICLES;
  }

  // Adjust visible stock for unsynced server reservations so visitors never oversell
  const adjustedProducts = products.map((p) => {
    const reserved = ledger.reservedStock[p.id] ?? 0;
    const effectiveStock = p.format === 'digital' ? p.stockQuantity : Math.max(0, p.stockQuantity - reserved);
    return {
      ...p,
      stockQuantity: effectiveStock,
      availability: computeAvailability({ format: p.format, stockQuantity: effectiveStock }),
    };
  });

  // Expose digital library catalog without leaking private storagePaths (merging Firestore, server registry, products, and seed)
  const registry = loadAssetRegistry();
  const assetMap = new Map<string, DigitalAsset>();

  const seedSource = isFirestoreSeeded ? freeAssets : SEED_DIGITAL_ASSETS;
  for (const a of seedSource) {
    if (!registry.deletedIds[a.id]) {
      assetMap.set(a.id, a);
    }
  }
  // If Firestore is seeded, still retain paid seed assets unless explicitly replaced or deleted
  if (isFirestoreSeeded) {
    for (const a of SEED_DIGITAL_ASSETS) {
      if (a.accessPolicy === 'paid_verified' && !registry.deletedIds[a.id] && !assetMap.has(a.id)) {
        assetMap.set(a.id, a);
      }
    }
  }
  // Overlay server registry (authoritative for admin-managed free & paid assets)
  for (const a of Object.values(registry.assets)) {
    if (!registry.deletedIds[a.id]) {
      assetMap.set(a.id, a);
    }
  }
  // Ensure every published digital/bundle product with digitalAssetId appears in the digital library
  for (const p of adjustedProducts) {
    if ((p.format === 'digital' || p.format === 'bundle') && p.digitalAssetId && !registry.deletedIds[p.digitalAssetId]) {
      const existing = assetMap.get(p.digitalAssetId);
      if (existing) {
        if (!existing.productId) {
          assetMap.set(p.digitalAssetId, { ...existing, productId: p.id });
        }
      } else {
        assetMap.set(p.digitalAssetId, {
          id: p.digitalAssetId,
          productId: p.id,
          title: p.title,
          description: p.shortDescription,
          targetRole: p.targetRole,
          subject: p.examType,
          fileType: p.format === 'bundle' ? 'ملحق رقمي مع الكتاب' : 'كتاب / حقيبة رقمية',
          accessPolicy: 'paid_verified',
          active: true,
          downloadCount: 0,
          createdAt: p.createdAt,
        });
      }
    }
  }

  const digitalLibrary: DigitalAsset[] = Array.from(assetMap.values())
    .filter((a) => a.active)
    .map((a) => ({
      ...a,
      storagePath: undefined,
      downloadCount: (a.downloadCount ?? 0) + (ledger.downloadCounts[a.id] ?? 0),
    }));

  return {
    isFirestoreSeeded,
    categories: categories.sort((a, b) => a.displayOrder - b.displayOrder),
    products: adjustedProducts,
    promotions,
    siteSettings,
    digitalLibrary,
    exams,
    questions,
    courses,
    lessons: lessons.sort((a, b) => a.displayOrder - b.displayOrder),
    articles: articles.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || '')),
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Use higher JSON limit only for admin digital file upload endpoint
  const defaultJson = express.json({ limit: '2mb' });
  const uploadJson = express.json({ limit: '20mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/admin/digital-assets/upload') {
      uploadJson(req, res, next);
      return;
    }
    defaultJson(req, res, next);
  });

  // Explicitly block direct public HTTP access to private storage and server configuration files
  app.use((req, res, next) => {
    const normalizedPath = req.path.toLowerCase();
    if (
      normalizedPath === '/storage' ||
      normalizedPath.startsWith('/storage/') ||
      normalizedPath === '/.env' ||
      normalizedPath === '/.env.example' ||
      normalizedPath === '/firestore.rules' ||
      normalizedPath === '/firebase-blueprint.json'
    ) {
      res.status(403).json({ error: 'الوصول المباشر إلى الملفات الخاصة محظور.' });
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'bewaba-tarbia', projectId: firebaseConfig.projectId });
  });

  // Public Bootstrap Snapshot
  app.get('/api/public/bootstrap', async (_req, res) => {
    try {
      const snapshot = await fetchPublicCatalogSnapshot();
      res.json(snapshot);
    } catch (err) {
      console.error('Bootstrap error:', err);
      res.status(500).json({ error: 'تعذر تحميل بيانات المنصة.' });
    }
  });

  // Public Exam Details (Never exposes correctAnswerIndex or explanation)
  app.get('/api/public/exams/:id', async (req, res) => {
    try {
      const snapshot = await fetchPublicCatalogSnapshot();
      const exam = snapshot.exams.find((e) => e.id === req.params.id || e.slug === req.params.id);
      if (!exam) {
        res.status(404).json({ error: 'الاختبار غير موجود أو غير منشور.' });
        return;
      }
      const examQuestions = exam.questionIds
        .map((qid) => snapshot.questions.find((q) => q.id === qid))
        .filter((q): q is Question => Boolean(q));
      res.json({ exam, questions: examQuestions });
    } catch {
      res.status(500).json({ error: 'تعذر تحميل الاختبار.' });
    }
  });

  // Server-Side Test Grading
  app.post('/api/tests/:id/submit', rateLimit(30, 60_000), async (req, res) => {
    try {
      const snapshot = await fetchPublicCatalogSnapshot();
      const exam = snapshot.exams.find((e) => e.id === req.params.id || e.slug === req.params.id);
      if (!exam) {
        res.status(404).json({ error: 'الاختبار غير موجود.' });
        return;
      }
      const answers = (req.body?.answers ?? {}) as Record<string, number>;
      const keyStore = loadQuestionKeys();

      let score = 0;
      const results = exam.questionIds.map((qid) => {
        const key = keyStore[qid];
        const selectedIndex = typeof answers[qid] === 'number' ? answers[qid] : -1;
        const correctAnswerIndex = key ? key.correctAnswerIndex : 0;
        const isCorrect = selectedIndex === correctAnswerIndex;
        if (isCorrect) score += 1;
        return {
          questionId: qid,
          selectedIndex,
          correctAnswerIndex,
          isCorrect,
          explanation: key?.explanation ?? '',
        };
      });

      const total = exam.questionIds.length;
      const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
      res.json({ examId: exam.id, score, total, percentage, results });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء تصحيح الاختبار.' });
    }
  });

  // Server-Authoritative Order Creation
  app.post('/api/orders', rateLimit(12, 60_000), async (req, res) => {
    try {
      const body = req.body as Partial<CheckoutInput>;
      const validation = validateCheckoutInput(body);
      if (!validation.valid) {
        res.status(400).json({ error: 'يرجى التحقق من الحقول المطلوبة.', fieldErrors: validation.errors });
        return;
      }

      const ledger = loadLedger();
      const clientRequestId = (body.clientRequestId ?? '').trim();
      if (clientRequestId && ledger.idempotency[clientRequestId]) {
        const existingRef = ledger.idempotency[clientRequestId];
        const existingOrder = ledger.orders[existingRef];
        if (existingOrder) {
          res.status(200).json({
            orderReference: existingOrder.orderReference,
            confirmationToken: signOrderToken(existingOrder.orderReference),
            order: existingOrder,
            deduplicated: true,
          });
          return;
        }
      }

      const snapshot = await fetchPublicCatalogSnapshot();
      // Pass raw Firestore/seed products without double-subtracting reservedStock since calculateTrustedOrderTotals subtracts it cleanly
      const rawProducts = snapshot.products.map((p) => ({
        ...p,
        stockQuantity: p.format === 'digital' ? p.stockQuantity : p.stockQuantity + (ledger.reservedStock[p.id] ?? 0),
      }));

      const calc = calculateTrustedOrderTotals({
        requestedItems: body.items!,
        catalogProducts: rawProducts,
        activePromotions: snapshot.promotions,
        deliveryConfig: snapshot.siteSettings.deliveryConfig,
        wilayaCode: body.wilayaCode!,
        deliveryType: body.deliveryType === 'stop_desk' ? 'stop_desk' : 'home',
        reservedStockByProductId: ledger.reservedStock,
      });

      if (calc.ok === false) {
        res.status(400).json({ error: calc.error });
        return;
      }

      const nowIso = new Date().toISOString();
      const year = new Date().getFullYear();
      const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
      const orderReference = `BT-${year}-${randomPart}`;
      const paymentMethod = calc.data.requiresPhysicalDelivery
        ? body.paymentMethod === 'admin_verified_transfer'
          ? 'admin_verified_transfer'
          : 'cash_on_delivery'
        : 'admin_verified_transfer';

      const order: Order = {
        id: orderReference,
        orderReference,
        customerName: body.customerName!.trim(),
        phoneNumber: normalizeAlgerianPhone(body.phoneNumber!),
        wilaya: calc.data.wilayaName,
        wilayaCode: body.wilayaCode!,
        commune: body.commune!.trim(),
        deliveryAddress: body.deliveryAddress!.trim(),
        items: calc.data.items,
        subtotal: calc.data.subtotal,
        deliveryFee: calc.data.deliveryFee,
        discountAmount: calc.data.discountAmount,
        totalAmount: calc.data.totalAmount,
        paymentMethod,
        paymentStatus: 'pending',
        orderStatus: 'new',
        statusHistory: [
          {
            status: 'new',
            changedAt: nowIso,
            changedBy: 'system',
            note: 'تم إنشاء الطلب من المتجر الإلكتروني',
          },
        ],
        customerNotes: (body.customerNotes ?? '').trim(),
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      // Reserve physical stock atomically in server ledger
      for (const item of order.items) {
        if (item.format === 'physical' || item.format === 'bundle') {
          ledger.reservedStock[item.productId] = (ledger.reservedStock[item.productId] ?? 0) + item.quantity;
        }
      }

      ledger.orders[orderReference] = order;
      if (clientRequestId) {
        ledger.idempotency[clientRequestId] = orderReference;
      }
      saveLedger(ledger);

      res.status(201).json({
        orderReference,
        confirmationToken: signOrderToken(orderReference),
        order,
      });
    } catch (err) {
      console.error('Order creation error:', err);
      res.status(500).json({ error: 'حدث خطأ أثناء تسجيل الطلب. يرجى المحاولة مجدداً.' });
    }
  });

  // Order Confirmation Lookup (requires reference + HMAC token or matching phone)
  app.get('/api/orders/lookup', rateLimit(25, 60_000), (req, res) => {
    const ref = String(req.query.ref ?? '').trim();
    const token = String(req.query.token ?? '').trim();
    const phone = normalizeAlgerianPhone(String(req.query.phone ?? ''));

    if (!ref) {
      res.status(400).json({ error: 'يرجى تحديد رقم مرجع الطلب.' });
      return;
    }

    const ledger = loadLedger();
    const order = ledger.orders[ref];
    if (!order) {
      res.status(404).json({ error: 'لم يتم العثور على الطلب.' });
      return;
    }

    const tokenOk = token && token === signOrderToken(ref);
    const phoneOk = phone && normalizeAlgerianPhone(order.phoneNumber) === phone;

    if (!tokenOk && !phoneOk) {
      res.status(403).json({ error: 'يرجى إدخال رقم الهاتف المطابق للطلب أو رابط التأكيد الصحيح.' });
      return;
    }

    const { internalNotes: _hidden, ...publicReceipt } = order;
    res.json({ order: publicReceipt });
  });

  // Protected Digital Asset Download
  app.get('/api/digital-assets/:id/download', async (req, res) => {
    const assetId = req.params.id;
    if (!isValidDocumentId(assetId)) {
      res.status(400).json({ error: 'معرف الملف غير صالح.' });
      return;
    }

    const adminAuthResult = req.headers.authorization
      ? await verifyAdminBearer(req.headers.authorization)
      : null;
    const adminUser = adminAuthResult && adminAuthResult.ok ? adminAuthResult.admin : null;

    const registry = loadAssetRegistry();
    let assetMeta: DigitalAsset | undefined;

    if (!registry.deletedIds[assetId]) {
      assetMeta = registry.assets[assetId];
    }

    if (!assetMeta) {
      try {
        const fsAsset = await getFirestoreDoc<DigitalAsset>(
          'digitalAssets',
          assetId,
          adminUser?.token,
        ).catch(() => null);
        if (fsAsset) assetMeta = fsAsset;
      } catch {
        // Ignore public Firestore denial on paid asset; resolve from registry/seed
      }
    }

    if (!assetMeta && !registry.deletedIds[assetId]) {
      assetMeta = SEED_DIGITAL_ASSETS.find((a) => a.id === assetId);
    }

    const orderRef = String(req.query.orderRef ?? '').trim().toUpperCase();
    const phone = normalizeAlgerianPhone(String(req.query.phone ?? ''));
    const token = String(req.query.token ?? '').trim();

    const ledger = loadLedger();
    const order = orderRef ? ledger.orders[orderRef] ?? null : null;
    const identityMatched = Boolean(
      order &&
        ((token && token === signOrderToken(orderRef)) ||
          (phone && normalizeAlgerianPhone(order.phoneNumber) === phone)),
    );

    const entitlement = verifyDigitalAssetEntitlement({
      asset: assetMeta,
      order,
      identityMatched,
      isAdmin: Boolean(adminUser),
    });

    if (entitlement.allowed === false) {
      res.status(entitlement.status).json({ error: entitlement.error });
      return;
    }

    const safeFileName = path.basename(assetMeta!.storagePath || `${assetId}.txt`);
    const resolvedPath = path.resolve(ASSETS_DIR, safeFileName);
    if (!resolvedPath.startsWith(ASSETS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'الملف الفعلي غير موجود على الخادم بعد.' });
      return;
    }

    ledger.downloadCounts[assetId] = (ledger.downloadCounts[assetId] ?? 0) + 1;
    saveLedger(ledger);

    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.download(resolvedPath, safeFileName);
  });

  // Public Contact Form
  app.post('/api/contact', rateLimit(10, 60_000), (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim();
    const phone = String(req.body?.phone ?? '').trim();
    const subject = String(req.body?.subject ?? '').trim();
    const message = String(req.body?.message ?? '').trim();

    if (name.length < 2 || subject.length < 2 || message.length < 5) {
      res.status(400).json({ error: 'يرجى ملء الاسم والموضوع والرسالة بشكل صحيح.' });
      return;
    }

    const ledger = loadLedger();
    const record: ContactMessageRecord = {
      id: `msg-${Date.now()}`,
      name: name.slice(0, 120),
      email: email.slice(0, 160),
      phone: phone.slice(0, 30),
      subject: subject.slice(0, 180),
      message: message.slice(0, 2000),
      createdAt: new Date().toISOString(),
    };
    ledger.contactMessages.unshift(record);
    saveLedger(ledger);
    res.status(201).json({ ok: true, id: record.id });
  });

  // Admin Protected Endpoints
  app.get('/api/admin/me', requireAdmin, (req: AdminRequest, res) => {
    res.json({
      ok: true,
      admin: {
        uid: req.adminUser?.uid,
        email: req.adminUser?.email,
        role: req.adminUser?.role ?? 'super_admin',
        permissions: req.adminUser?.permissions ?? ['*'],
      },
    });
  });

  app.get('/api/admin/orders', requireAdmin, async (req: AdminRequest, res) => {
    const ledger = loadLedger();
    let firestoreOrders: Order[] = [];
    try {
      firestoreOrders = await runFirestoreQuery<Order>('orders', undefined, undefined, req.adminUser!.token);
    } catch {
      firestoreOrders = [];
    }

    const merged = new Map<string, Order & { syncedToFirestore?: boolean }>();
    for (const o of firestoreOrders) {
      merged.set(o.orderReference, { ...o, syncedToFirestore: true });
    }
    for (const o of Object.values(ledger.orders)) {
      const existing = merged.get(o.orderReference);
      const isSynced = Boolean(existing || ledger.syncedOrderIds[o.orderReference]);
      if (!existing || String(o.updatedAt ?? '') >= String(existing.updatedAt ?? '')) {
        merged.set(o.orderReference, { ...o, syncedToFirestore: isSynced });
      }
    }

    const list = Array.from(merged.values()).sort((a, b) =>
      String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')),
    );
    res.json({ orders: list, reservedStock: ledger.reservedStock });
  });

  app.post('/api/admin/orders/:ref/status', requireAdmin, async (req: AdminRequest, res) => {
    const ref = req.params.ref;
    const { orderStatus, paymentStatus, internalNotes } = req.body as {
      orderStatus?: OrderStatus;
      paymentStatus?: PaymentStatus;
      internalNotes?: string;
    };

    const ledger = loadLedger();
    let order: Order | null = ledger.orders[ref] ?? null;
    let alreadySyncedToFirestore = Boolean(ledger.syncedOrderIds[ref]);

    if (!order) {
      const fsOrder = await getFirestoreDoc<Order>('orders', ref, req.adminUser!.token).catch(() => null);
      if (fsOrder) {
        order = fsOrder;
        alreadySyncedToFirestore = true;
      }
    }

    if (!order) {
      res.status(404).json({ error: 'الطلب غير موجود في سجل الخادم أو قاعدة البيانات.' });
      return;
    }

    const prevStatus = order.orderStatus;
    const nowIso = new Date().toISOString();

    if (orderStatus && orderStatus !== prevStatus) {
      // Only mutate ledger reservedStock if this order hasn't already been deducted in Firestore
      if (!alreadySyncedToFirestore) {
        if (orderStatus === 'cancelled' && prevStatus !== 'cancelled') {
          for (const item of order.items) {
            if (item.format === 'physical' || item.format === 'bundle') {
              ledger.reservedStock[item.productId] = Math.max(
                0,
                (ledger.reservedStock[item.productId] ?? 0) - item.quantity,
              );
            }
          }
        } else if (prevStatus === 'cancelled' && orderStatus !== 'cancelled') {
          for (const item of order.items) {
            if (item.format === 'physical' || item.format === 'bundle') {
              ledger.reservedStock[item.productId] = (ledger.reservedStock[item.productId] ?? 0) + item.quantity;
            }
          }
        }
      }

      order.orderStatus = orderStatus;
      order.statusHistory = [
        ...(order.statusHistory ?? []),
        {
          status: orderStatus,
          changedAt: nowIso,
          changedBy: req.adminUser!.email,
        },
      ];
    }

    if (paymentStatus) {
      order.paymentStatus = paymentStatus;
    }

    const canFulfillDigital =
      order.orderStatus !== 'cancelled' &&
      (order.paymentStatus === 'verified' || order.paymentStatus === 'paid');
    order.items = order.items.map((it) =>
      it.format === 'digital' || it.format === 'bundle'
        ? { ...it, digitalFulfilled: canFulfillDigital }
        : it,
    );

    if (typeof internalNotes === 'string') {
      order.internalNotes = internalNotes.slice(0, 1000);
    }

    order.updatedAt = nowIso;
    ledger.orders[ref] = order;
    saveLedger(ledger);
    res.json({ ok: true, order, syncedToFirestore: alreadySyncedToFirestore, previousOrderStatus: prevStatus });
  });

  app.post('/api/admin/sync-ledger', requireAdmin, (req, res) => {
    const { orderReference, deductReservedForProductIds } = req.body as {
      orderReference?: string;
      deductReservedForProductIds?: Record<string, number>;
    };
    const ledger = loadLedger();
    if (orderReference) {
      ledger.syncedOrderIds[orderReference] = true;
    }
    if (deductReservedForProductIds) {
      for (const [pid, qty] of Object.entries(deductReservedForProductIds)) {
        ledger.reservedStock[pid] = Math.max(0, (ledger.reservedStock[pid] ?? 0) - qty);
      }
    }
    saveLedger(ledger);
    res.json({ ok: true });
  });

  app.get('/api/admin/question-keys', requireAdmin, async (req: AdminRequest, res) => {
    const keys: Record<string, QuestionKey> = {};
    for (const seedKey of SEED_QUESTION_KEYS) {
      keys[seedKey.questionId] = seedKey;
    }
    Object.assign(keys, loadQuestionKeys());
    try {
      const fsKeys = await runFirestoreQuery<QuestionKey>(
        'questionKeys',
        undefined,
        undefined,
        req.adminUser!.token,
      );
      for (const fk of fsKeys) {
        if (fk.questionId) {
          keys[fk.questionId] = {
            questionId: fk.questionId,
            correctAnswerIndex: Number(fk.correctAnswerIndex ?? 0),
            explanation: fk.explanation ?? '',
          };
        }
      }
    } catch {
      // Fallback to seed + local storage keys if Firestore is unreachable
    }
    res.json({ keys });
  });

  app.post('/api/admin/question-keys', requireAdmin, (req, res) => {
    const key = req.body as QuestionKey;
    if (!key?.questionId || !isValidDocumentId(key.questionId) || typeof key.correctAnswerIndex !== 'number') {
      res.status(400).json({ error: 'بيانات مفتاح الإجابة غير صالحة.' });
      return;
    }
    const keys = loadQuestionKeys();
    keys[key.questionId] = {
      questionId: key.questionId,
      correctAnswerIndex: key.correctAnswerIndex,
      explanation: key.explanation ?? '',
    };
    saveQuestionKeys(keys);
    res.json({ ok: true });
  });

  app.get('/api/admin/digital-assets', requireAdmin, async (req: AdminRequest, res) => {
    const ledger = loadLedger();
    const registry = loadAssetRegistry();
    let fsAssets: DigitalAsset[] = [];
    try {
      fsAssets = await runFirestoreQuery<DigitalAsset>('digitalAssets', undefined, undefined, req.adminUser!.token);
    } catch {
      fsAssets = [];
    }

    const merged = new Map<string, DigitalAsset>();
    const baseList = fsAssets.length > 0 ? fsAssets : SEED_DIGITAL_ASSETS;
    for (const a of baseList) {
      if (!registry.deletedIds[a.id]) {
        merged.set(a.id, a);
      }
    }
    for (const a of Object.values(registry.assets)) {
      if (!registry.deletedIds[a.id]) {
        merged.set(a.id, a);
      }
    }

    const assets = Array.from(merged.values()).map((a) => {
      const safeFile = a.storagePath ? path.basename(a.storagePath) : '';
      const resolved = safeFile ? path.resolve(ASSETS_DIR, safeFile) : '';
      const fileExists = Boolean(
        resolved && resolved.startsWith(ASSETS_DIR + path.sep) && fs.existsSync(resolved),
      );
      return {
        ...a,
        downloadCount: (a.downloadCount ?? 0) + (ledger.downloadCounts[a.id] ?? 0),
        fileExists,
      };
    });

    res.json({ assets });
  });

  app.post('/api/admin/digital-assets/upload', requireAdmin, (req, res) => {
    const { fileName, contentBase64, textContent } = req.body as {
      fileName?: string;
      contentBase64?: string;
      textContent?: string;
    };
    if (!fileName) {
      res.status(400).json({ error: 'اسم الملف مطلوب.' });
      return;
    }
    const rawBase = path.basename(fileName).trim();
    const ext = path.extname(rawBase).toLowerCase();
    if (!ext || !ALLOWED_ASSET_EXTENSIONS.has(ext)) {
      res.status(400).json({
        error: 'صيغة الملف غير مدعومة. الصيغ المسموحة: PDF, DOCX, DOC, EPUB, ZIP, TXT, MD, CSV.',
      });
      return;
    }

    const stem = path
      .basename(rawBase, ext)
      .replace(/[^a-zA-Z0-9._-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || `asset-${Date.now()}`;
    const safeName = `${stem}${ext}`;
    const target = path.resolve(ASSETS_DIR, safeName);
    if (!target.startsWith(ASSETS_DIR + path.sep)) {
      res.status(400).json({ error: 'مسار غير مسموح.' });
      return;
    }

    if (contentBase64) {
      const cleanBase64 = contentBase64.includes(',') ? contentBase64.split(',').pop()! : contentBase64;
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
        res.status(400).json({ error: 'حجم الملف غير صالح أو يتجاوز الحد المسموح (15 ميغابايت).' });
        return;
      }
      fs.writeFileSync(target, buffer);
      res.json({ ok: true, storagePath: safeName, sizeBytes: buffer.length });
      return;
    }

    if (typeof textContent === 'string' && textContent.trim().length > 0) {
      const buffer = Buffer.from(textContent, 'utf8');
      if (buffer.length > MAX_UPLOAD_BYTES) {
        res.status(400).json({ error: 'حجم النص يتجاوز الحد المسموح.' });
        return;
      }
      fs.writeFileSync(target, buffer);
      res.json({ ok: true, storagePath: safeName, sizeBytes: buffer.length });
      return;
    }

    res.status(400).json({ error: 'يرجى إرفاق ملف أو إدخال محتوى نصي.' });
  });

  app.post('/api/admin/digital-assets/register', requireAdmin, (req, res) => {
    const asset = req.body as Partial<DigitalAsset>;
    if (!asset?.id || !isValidDocumentId(asset.id) || !asset.title?.trim()) {
      res.status(400).json({ error: 'بيانات الأصل الرقمي غير مكتملة.' });
      return;
    }
    const registry = loadAssetRegistry();
    const normalized: DigitalAsset = {
      id: asset.id,
      productId: asset.productId?.trim() || undefined,
      title: asset.title.trim(),
      description: asset.description?.trim() ?? '',
      targetRole: asset.targetRole?.trim() ?? '',
      subject: asset.subject?.trim() ?? '',
      fileType: asset.fileType?.trim() || 'وثيقة رقمية',
      storagePath: asset.storagePath ? path.basename(asset.storagePath.trim()) : undefined,
      accessPolicy: asset.accessPolicy === 'paid_verified' ? 'paid_verified' : 'free',
      active: asset.active !== false,
      downloadCount: Number(asset.downloadCount ?? 0),
      createdAt: asset.createdAt || new Date().toISOString(),
    };
    registry.assets[normalized.id] = normalized;
    delete registry.deletedIds[normalized.id];
    saveAssetRegistry(registry);
    res.json({ ok: true, asset: normalized });
  });

  app.delete('/api/admin/digital-assets/:id', requireAdmin, (req, res) => {
    const assetId = req.params.id;
    if (!isValidDocumentId(assetId)) {
      res.status(400).json({ error: 'معرف الملف غير صالح.' });
      return;
    }
    const registry = loadAssetRegistry();
    const existing = registry.assets[assetId] ?? SEED_DIGITAL_ASSETS.find((a) => a.id === assetId);
    delete registry.assets[assetId];
    registry.deletedIds[assetId] = true;
    saveAssetRegistry(registry);

    // Delete underlying private file only if not referenced by any remaining active registry entry
    if (existing?.storagePath) {
      const safeName = path.basename(existing.storagePath);
      const stillReferenced = Object.values(registry.assets).some(
        (a) => a.storagePath && path.basename(a.storagePath) === safeName,
      );
      if (!stillReferenced) {
        const target = path.resolve(ASSETS_DIR, safeName);
        if (target.startsWith(ASSETS_DIR + path.sep) && fs.existsSync(target)) {
          fs.unlinkSync(target);
        }
      }
    }

    res.json({ ok: true });
  });

  app.get('/api/admin/contact-messages', requireAdmin, (_req, res) => {
    const ledger = loadLedger();
    res.json({ messages: ledger.contactMessages });
  });

  // SEO robots.txt & sitemap.xml
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /checkout',
        'Disallow: /cart',
        'Disallow: /order-success',
        'Disallow: /api/',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n'),
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const snapshot = await fetchPublicCatalogSnapshot();
    const urls = [
      '/',
      '/books',
      '/digital-library',
      '/tests',
      '/courses',
      '/articles',
      '/about',
      '/contact',
      '/faq',
      '/privacy',
      '/terms',
      ...snapshot.categories.map((c) => `/categories/${c.slug}`),
      ...snapshot.products.map((p) => `/books/${p.slug}`),
      ...snapshot.articles.map((a) => `/articles/${a.slug}`),
      ...snapshot.courses.map((c) => `/courses/${c.slug}`),
      ...snapshot.exams.map((e) => `/tests/${e.id}`),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${baseUrl}${u}</loc></url>`).join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Bewaba Tarbia server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
