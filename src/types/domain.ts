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

export type AdSenseFormat = 'auto' | 'horizontal' | 'vertical' | 'rectangle';

export interface AdSenseSlotConfig {
  enabled: boolean;
  slotId: string;
  format: AdSenseFormat;
  label?: string;
}

export interface AdSenseSidebarSlotConfig extends AdSenseSlotConfig {
  position: 'left' | 'right';
}

export interface AdSenseConfig {
  enabled: boolean;
  clientId: string;
  testMode: boolean;
  bottomAd: AdSenseSlotConfig;
  sidebarAd: AdSenseSidebarSlotConfig;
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
  adsenseConfig?: AdSenseConfig;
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

export type DigitalAssetSourceType = 'local' | 'external_url' | 'google_drive';

export interface DigitalAsset {
  id: string;
  productId?: string;
  title: string;
  description: string;
  targetRole: string;
  subject: string;
  fileType: string;
  storagePath?: string;
  sourceType?: DigitalAssetSourceType;
  externalUrl?: string;
  fileSizeBytes?: number;
  pageCount?: number;
  isPdf?: boolean;
  googleDriveEmbedUrl?: string | null;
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

export type ExamEducationLevel = 'primary' | 'middle' | 'secondary';
export type ExamTerm = 'first' | 'second' | 'third' | 'annual';
export type ExamDocumentType = 'test' | 'examination' | 'official_exam' | 'practice_exam';
export type ExamAttachmentRole = 'question_paper' | 'model_answer' | 'supplement';
export type ExamPdfSourceType = 'local' | 'external_url' | 'google_drive';

export const EXAM_EDUCATION_LEVEL_LABELS: Record<ExamEducationLevel, string> = {
  primary: 'التعليم الابتدائي',
  middle: 'التعليم المتوسط',
  secondary: 'التعليم الثانوي',
};

export const EXAM_TERM_LABELS: Record<ExamTerm, string> = {
  first: 'الفصل الأول',
  second: 'الفصل الثاني',
  third: 'الفصل الثالث',
  annual: 'دورة رسمية / سنوي',
};

export const EXAM_DOCUMENT_TYPE_LABELS: Record<ExamDocumentType, string> = {
  test: 'فرض محروس',
  examination: 'اختبار فصلي',
  official_exam: 'امتحان رسمي',
  practice_exam: 'نموذج تدريبي',
};

export const EXAM_ATTACHMENT_ROLE_LABELS: Record<ExamAttachmentRole, string> = {
  question_paper: 'موضوع الامتحان',
  model_answer: 'التصحيح النموذجي',
  supplement: 'ملحق إضافي',
};

export const EXAM_SUBJECTS = [
  'الرياضيات',
  'اللغة العربية',
  'العلوم الفيزيائية',
  'علوم الطبيعة والحياة',
  'اللغة الفرنسية',
  'اللغة الإنجليزية',
  'التاريخ والجغرافيا',
  'العلوم الإسلامية',
  'الفلسفة',
  'التربية المدنية',
] as const;

export const EXAM_ACADEMIC_YEARS = [
  '2025/2026',
  '2024/2025',
  '2023/2024',
  '2022/2023',
] as const;

export interface ExamPdfAttachment {
  id: string;
  title: string;
  role: ExamAttachmentRole;
  sourceType: ExamPdfSourceType;
  storagePath?: string;
  externalUrl?: string;
  fileName: string;
  fileSizeBytes?: number;
  pageCount?: number;
  isAvailable: boolean;
}

export interface ExamDocument {
  id: string;
  title: string;
  slug: string;
  description: string;
  educationLevel: ExamEducationLevel;
  gradeLabel: string;
  subject: string;
  academicYear: string;
  term: ExamTerm;
  examType: ExamDocumentType;
  durationMinutes?: number;
  publishedDate: string;
  isPublished: boolean;
  downloadCount: number;
  attachments: ExamPdfAttachment[];
  createdAt: string;
  updatedAt: string;
}

