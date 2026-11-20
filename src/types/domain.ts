export type ProductFormat = 'physical' | 'digital' | 'bundle';
export type AvailabilityStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'digital_instant';

export type OrderStatus =
  | 'new'
  | 'pending_confirmation'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'cash_on_delivery' | 'admin_verified_transfer';
export type PaymentStatus = 'pending' | 'verified' | 'paid' | 'refunded';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'جديد',
  pending_confirmation: 'قيد التأكيد',
  confirmed: 'مؤكد',
  preparing: 'قيد التحضير',
  shipped: 'قيد الشحن',
  delivered: 'تم التسليم',
  cancelled: 'ملغى',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: 'في انتظار التأكيد',
  verified: 'تم التحقق',
  paid: 'مدفوع',
  refunded: 'مسترجع',
};

export const FORMAT_LABELS: Record<ProductFormat, string> = {
  physical: 'كتاب ورقي',
  digital: 'نسخة رقمية (PDF)',
  bundle: 'حزمة (ورقي + رقمي)',
};

export const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  in_stock: 'متوفر',
  low_stock: 'كمية محدودة',
  out_of_stock: 'نفد المخزون',
  digital_instant: 'نسخة رقمية',
};

export const TARGET_ROLES = [
  'أستاذ التعليم الابتدائي',
  'أستاذ التعليم المتوسط',
  'أستاذ التعليم الثانوي',
  'مدير متوسطة',
  'مدير مدرسة ابتدائية',
  'مساعد مدير مدرسة ابتدائية',
  'مدير مؤسسة تربوية',
  'مشرف تربية',
  'مربي متخصص في الدعم التربوي',
  'مستشار محلل للتوجيه والإرشاد المدرسي والمهني',
  'مستشار التوجيه والإرشاد',
  'مفتش التربية الوطنية',
  'مقتصد / مسير مالي',
] as const;

export const EXAM_TYPES = [
  'مسابقة توظيف الأساتذة',
  'امتحان الترقية المهنية',
  'مسابقة الإدارة والتفتيش',
  'مسابقة مشرفي التربية والدعم التربوي',
  'مسابقة التوجيه والإرشاد المدرسي',
  'التكوين البيداغوجي التحضيري',
  'التشريع المدرسي والتسيير',
] as const;

export interface Product {
  id: string;
  title: string;
  slug: string;
  description: string;
  shortDescription: string;
  coverImage: string;
  gallery: string[];
  categoryId: string;
  targetRole: string;
  examType: string;
  format: ProductFormat;
  price: number;
  stockQuantity: number;
  availability: AvailabilityStatus;
  edition: string;
  pageCount: number;
  digitalAssetId?: string;
  isPublished: boolean;
  isFeatured: boolean;
  salesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  parentId?: string;
  displayOrder: number;
  isActive: boolean;
}

export interface OrderItemSnapshot {
  productId: string;
  title: string;
  slug: string;
  format: ProductFormat;
  unitPrice: number;
  originalUnitPrice: number;
  quantity: number;
  lineTotal: number;
  digitalAssetId?: string;
  digitalFulfilled?: boolean;
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  changedAt: string;
  changedBy: string;
  note?: string;
}

export interface Order {
  id: string;
  orderReference: string;
  customerName: string;
  phoneNumber: string;
  wilaya: string;
  wilayaCode: string;
  commune: string;
  deliveryAddress: string;
  items: OrderItemSnapshot[];
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  statusHistory: OrderStatusHistoryEntry[];
  customerNotes?: string;
  internalNotes?: string;
  digitalAccessToken?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WilayaDeliveryRule {
  code: string;
  nameAr: string;
  nameFr: string;
  homeDeliveryFee: number;
  stopDeskFee: number;
  estimatedDaysText: string;
  isAvailable: boolean;
  communes: string[];
}

export interface DeliveryConfig {
  enabled: boolean;
  temporaryPauseMessage: string;
  defaultNote: string;
  wilayas: WilayaDeliveryRule[];
}

export interface SiteSettings {
  id: string;
  brandNameAr: string;
  brandNameFr: string;
  tagline: string;
  currency: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  deliveryConfig: DeliveryConfig;
  seoDefaults: {
    titleSuffix: string;
    defaultDescription: string;
  };
  socialLinks: {
    facebook?: string;
    youtube?: string;
    telegram?: string;
  };
  legalPages: {
    aboutContent: string;
    privacyContent: string;
    termsContent: string;
    faqItems: Array<{ question: string; answer: string }>;
  };
  updatedAt: string;
}

export interface AdminUser {
  uid: string;
  email: string;
  role: 'super_admin' | 'editor' | 'order_manager';
  permissions: string[];
  isActive: boolean;
  createdAt: string;
}

export interface DigitalAsset {
  id: string;
  productId?: string;
  title: string;
  description: string;
  targetRole: string;
  subject: string;
  fileType: string;
  storagePath?: string;
  accessPolicy: 'free' | 'paid_verified';
  active: boolean;
  downloadCount: number;
  createdAt: string;
}

export interface Question {
  id: string;
  categoryId?: string;
  targetRole: string;
  subject: string;
  questionText: string;
  questionType: 'mcq';
  options: string[];
  difficulty: 'easy' | 'medium' | 'hard';
  sourceReference?: string;
  isPublished: boolean;
}

export interface QuestionKey {
  questionId: string;
  correctAnswerIndex: number;
  explanation?: string;
}

export interface Exam {
  id: string;
  title: string;
  slug: string;
  description: string;
  targetRole: string;
  subject: string;
  durationMinutes: number;
  questionIds: string[];
  isPublished: boolean;
}

export interface Course {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string;
  targetRole: string;
  price: number;
  publicationStatus: 'draft' | 'published' | 'archived';
}

export interface Lesson {
  id: string;
  courseId: string;
  title: string;
  content: string;
  resourceIds: string[];
  displayOrder: number;
  isPublished: boolean;
}

export interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string;
  category: string;
  sourceReference?: string;
  publicationStatus: 'draft' | 'published';
  publishedAt: string;
}

export interface Promotion {
  id: string;
  title: string;
  productIds: string[];
  discountType: 'percentage' | 'fixed_dzd';
  discountValue: number;
  startAt?: string;
  endAt?: string;
  active: boolean;
}

export interface CartItem {
  productId: string;
  quantity: number;
}
