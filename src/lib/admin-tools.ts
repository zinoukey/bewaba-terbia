import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type AdminUser,
  type Order,
} from '../types/domain';
import { isValidDocumentId } from './validation';

export type AdminRole = AdminUser['role'];

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'مسؤول عام (Super Admin)',
  editor: 'محرر محتوى ومنتجات',
  order_manager: 'مسير الطلبات والشحن',
};

export const ADMIN_SECTION_KEYS = [
  'dashboard',
  'orders',
  'products',
  'categories',
  'digital_assets',
  'questions',
  'exams',
  'courses',
  'lessons',
  'articles',
  'promotions',
  'reports',
  'settings',
  'users',
] as const;

export type AdminSectionKey = (typeof ADMIN_SECTION_KEYS)[number];

export const ADMIN_PERMISSION_LABELS: Record<AdminSectionKey, string> = {
  dashboard: 'لوحة القيادة',
  orders: 'الطلبات وبوليصات الشحن',
  products: 'المنتجات والكتب',
  categories: 'التصنيفات',
  digital_assets: 'الأصول الرقمية',
  questions: 'بنك الأسئلة',
  exams: 'الاختبارات التفاعلية',
  courses: 'المسارات التكوينية',
  lessons: 'الدروس',
  articles: 'المقالات',
  promotions: 'العروض والخصومات',
  reports: 'التقارير والرسائل',
  settings: 'الإعدادات والتوصيل',
  users: 'إدارة المشرفين',
};

export const DEFAULT_PERMISSIONS_BY_ROLE: Record<AdminRole, string[]> = {
  super_admin: ['*'],
  editor: [
    'dashboard',
    'products',
    'categories',
    'digital_assets',
    'questions',
    'exams',
    'courses',
    'lessons',
    'articles',
    'promotions',
  ],
  order_manager: ['dashboard', 'orders', 'reports'],
};

export function normalizeAdminPermissions(role: AdminRole, custom?: string[]): string[] {
  if (role === 'super_admin') return ['*'];
  const list = (custom && custom.length > 0 ? custom : DEFAULT_PERMISSIONS_BY_ROLE[role])
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && p.length <= 60);
  return Array.from(new Set(list)).slice(0, 30);
}

export function canAccessAdminSection(
  role: AdminRole | null | undefined,
  permissions: string[] | undefined,
  section: AdminSectionKey,
): boolean {
  if (!role) return false;
  if (role === 'super_admin') return true;
  if (section === 'users') return false;
  const effective = permissions && permissions.length > 0 ? permissions : DEFAULT_PERMISSIONS_BY_ROLE[role];
  return effective.includes('*') || effective.includes(section);
}

export function validateAdminUserInput(input: {
  uid: string;
  email: string;
  role: AdminRole;
}): { valid: true } | { valid: false; error: string } {
  const uid = input.uid.trim();
  const email = input.email.trim().toLowerCase();
  if (!isValidDocumentId(uid)) {
    return {
      valid: false,
      error: 'معرف المستخدم (UID) غير صالح. يجب أن يحتوي على أحرف إنجليزية وأرقام أو شرطات فقط.',
    };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    return { valid: false, error: 'البريد الإلكتروني غير صالح.' };
  }
  if (!['super_admin', 'editor', 'order_manager'].includes(input.role)) {
    return { valid: false, error: 'الدور الوظيفي المحدد غير صالح.' };
  }
  return { valid: true };
}

export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Neutralize CSV formula injection in Excel/LibreOffice unless pure numeric value
  const formulaUnsafe = /^[=+\-@\t\r]/.test(raw) && !/^-?\d+(\.\d+)?$/.test(raw);
  const safe = formulaUnsafe ? `'${raw}` : raw;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildOrdersCsv(orders: Order[]): string {
  const headers = [
    'مرجع الطلب',
    'التاريخ',
    'اسم العميل',
    'الهاتف',
    'الولاية',
    'البلدية',
    'العنوان',
    'المنتجات',
    'طريقة الدفع',
    'حالة الدفع',
    'حالة الطلب',
    'المجموع الفرعي (دج)',
    'التوصيل (دج)',
    'الخصم (دج)',
    'الإجمالي (دج)',
  ];

  const rows = orders.map((o) => {
    const itemsText = o.items.map((it) => `${it.title} (×${it.quantity})`).join(' | ');
    const paymentMethodLabel =
      o.paymentMethod === 'cash_on_delivery' ? 'الدفع عند الاستلام' : 'تحويل مؤكد من الإدارة';
    return [
      o.orderReference,
      (o.createdAt ?? '').slice(0, 19).replace('T', ' '),
      o.customerName,
      o.phoneNumber,
      `${o.wilayaCode ? `${o.wilayaCode} - ` : ''}${o.wilaya}`,
      o.commune,
      o.deliveryAddress,
      itemsText,
      paymentMethodLabel,
      PAYMENT_STATUS_LABELS[o.paymentStatus] ?? o.paymentStatus,
      ORDER_STATUS_LABELS[o.orderStatus] ?? o.orderStatus,
      o.subtotal,
      o.deliveryFee,
      o.discountAmount ?? 0,
      o.totalAmount,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // Prefix UTF-8 BOM for clean Arabic rendering in desktop spreadsheets
  return `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\r\n')}`;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function computeCodCollectionAmount(order: Order): number {
  if (order.orderStatus === 'cancelled') return 0;
  if (order.paymentStatus === 'paid' || order.paymentStatus === 'verified') return 0;
  const hasPhysical = order.items.some((it) => it.format === 'physical' || it.format === 'bundle');
  if (!hasPhysical && order.paymentMethod !== 'cash_on_delivery') return 0;
  return order.paymentMethod === 'cash_on_delivery' ? order.totalAmount : 0;
}

export function buildShippingLabelHtml(
  order: Order,
  options?: { brandName?: string; contactPhone?: string; contactAddress?: string },
): string {
  const brand = escapeHtml(options?.brandName || 'بوابة التربية | Bewaba Tarbia');
  const senderPhone = escapeHtml(options?.contactPhone || '0550 00 00 00');
  const senderAddress = escapeHtml(options?.contactAddress || 'الجزائر العاصمة — الجزائر');
  const codAmount = computeCodCollectionAmount(order);
  const paymentNote =
    order.orderStatus === 'cancelled'
      ? 'طلب ملغى — لا يُشحن'
      : codAmount > 0
        ? `المبلغ المستحق عند الاستلام: ${codAmount.toLocaleString('fr-DZ')} دج`
        : 'مدفوع / مؤكد مسبقاً — 0 دج للتحصيل عند التسليم';

  const itemsRows = order.items
    .map(
      (it) => `
      <tr>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(it.title)}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:center;">${Number(it.quantity)}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:left;">${Number(it.lineTotal).toLocaleString('fr-DZ')} دج</td>
      </tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>بوليصة شحن - ${escapeHtml(order.orderReference)}</title>
  <style>
    @page { size: A5 portrait; margin: 10mm; }
    body { font-family: 'Cairo', 'Tajawal', Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; background: #fff; }
    .slip { border: 2px solid #123B5D; border-radius: 10px; padding: 16px; max-width: 680px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 14px; }
    .ref-box { border: 1.5px dashed #123B5D; padding: 6px 12px; border-radius: 6px; font-family: monospace; font-size: 15px; font-weight: 800; direction: ltr; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px; }
    .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }
    .label { font-size: 11px; color: #475569; margin: 0 0 3px; }
    .val { font-size: 13px; font-weight: 700; margin: 0; }
    .cod-banner { background: ${codAmount > 0 ? '#123B5D' : '#006233'}; color: #fff; text-align: center; padding: 10px; border-radius: 8px; font-size: 15px; font-weight: 800; margin-top: 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
    th { text-align: right; background: #f1f5f9; padding: 6px 8px; border-bottom: 1px solid #cbd5e1; }
  </style>
</head>
<body>
  <div class="slip">
    <div class="header">
      <div>
        <div style="font-size:17px;font-weight:800;color:#123B5D;">${brand}</div>
        <div style="font-size:11px;color:#475569;margin-top:3px;">${senderAddress} · ${senderPhone}</div>
      </div>
      <div style="text-align:left;">
        <div class="ref-box">${escapeHtml(order.orderReference)}</div>
        <div style="font-size:11px;color:#475569;margin-top:4px;">${escapeHtml((order.createdAt ?? '').slice(0, 10))}</div>
      </div>
    </div>

    <div class="grid">
      <div class="card">
        <p class="label">المرسل إليه</p>
        <p class="val">${escapeHtml(order.customerName)}</p>
        <p class="val" dir="ltr" style="text-align:right;font-family:monospace;margin-top:4px;">${escapeHtml(order.phoneNumber)}</p>
      </div>
      <div class="card">
        <p class="label">وجهة التوصيل</p>
        <p class="val">${escapeHtml(order.wilayaCode ? `${order.wilayaCode} - ` : '')}${escapeHtml(order.wilaya)} — ${escapeHtml(order.commune)}</p>
        <p style="font-size:12px;margin:4px 0 0;color:#334155;">${escapeHtml(order.deliveryAddress)}</p>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>المنتج</th>
          <th style="text-align:center;">الكمية</th>
          <th style="text-align:left;">المجموع</th>
        </tr>
      </thead>
      <tbody>${itemsRows}</tbody>
    </table>

    ${order.customerNotes ? `<p style="font-size:12px;background:#fffbeb;border:1px solid #fde68a;padding:8px 10px;border-radius:6px;margin-top:10px;"><strong>ملاحظة العميل:</strong> ${escapeHtml(order.customerNotes)}</p>` : ''}

    <div class="cod-banner">${escapeHtml(paymentNote)}</div>
  </div>
</body>
</html>`;
}
