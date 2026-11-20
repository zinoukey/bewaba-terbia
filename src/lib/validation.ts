export interface CheckoutInput {
  customerName: string;
  phoneNumber: string;
  wilayaCode: string;
  commune: string;
  deliveryAddress: string;
  deliveryType: 'home' | 'stop_desk';
  paymentMethod: 'cash_on_delivery' | 'admin_verified_transfer';
  customerNotes?: string;
  items: Array<{ productId: string; quantity: number }>;
  clientRequestId?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const ALGERIAN_PHONE_REGEX = /^(?:\+213|00213|0)(?:5|6|7)\d{8}$/;
const ALGERIAN_LANDLINE_REGEX = /^(?:\+213|00213|0)(?:2|3|4)\d{7}$/;

export function normalizeAlgerianPhone(phone: string): string {
  return phone.replace(/[\s\-().]/g, '').trim();
}

export function isValidAlgerianPhone(phone: string): boolean {
  const clean = normalizeAlgerianPhone(phone);
  return ALGERIAN_PHONE_REGEX.test(clean) || ALGERIAN_LANDLINE_REGEX.test(clean);
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9-]+$/.test(slug) && slug.length >= 2 && slug.length <= 160;
}

export function isValidDocumentId(id: string): boolean {
  return /^[a-zA-Z0-9_-]+$/.test(id) && id.length >= 1 && id.length <= 128;
}

export function validateCheckoutInput(input: Partial<CheckoutInput>): ValidationResult {
  const errors: Record<string, string> = {};

  const name = (input.customerName ?? '').trim();
  if (name.length < 3 || name.length > 120) {
    errors.customerName = 'يرجى إدخال الاسم الكامل (من 3 إلى 120 حرفاً).';
  }

  const phone = normalizeAlgerianPhone(input.phoneNumber ?? '');
  if (!isValidAlgerianPhone(phone)) {
    errors.phoneNumber = 'يرجى إدخال رقم هاتف جزائري صحيح (مثال: 0550123456).';
  }

  const wilayaCode = (input.wilayaCode ?? '').trim();
  if (!/^\d{2}$/.test(wilayaCode)) {
    errors.wilayaCode = 'يرجى اختيار الولاية.';
  }

  const commune = (input.commune ?? '').trim();
  if (commune.length < 2 || commune.length > 100) {
    errors.commune = 'يرجى اختيار أو كتابة البلدية.';
  }

  const address = (input.deliveryAddress ?? '').trim();
  if (address.length < 5 || address.length > 300) {
    errors.deliveryAddress = 'يرجى إدخال عنوان التوصيل بدقة (5 أحرف على الأقل).';
  }

  if (input.customerNotes && input.customerNotes.length > 600) {
    errors.customerNotes = 'الملاحظات يجب ألا تتجاوز 600 حرف.';
  }

  if (!Array.isArray(input.items) || input.items.length === 0 || input.items.length > 50) {
    errors.items = 'سلة التسوق فارغة أو تتجاوز الحد المسموح.';
  } else {
    for (const item of input.items) {
      if (!item || !isValidDocumentId(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 50) {
        errors.items = 'بيانات المنتجات في السلة غير صالحة.';
        break;
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
