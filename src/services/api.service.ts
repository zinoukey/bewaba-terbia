import type { CheckoutInput } from '../lib/validation';
import type { DigitalAsset, ExamDocument, Order, OrderStatus, PaymentStatus } from '../types/domain';

export async function submitOrder(payload: CheckoutInput): Promise<{
  orderReference: string;
  confirmationToken: string;
  order: Order;
}> {
  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || 'تعذر تسجيل الطلب.') as Error & {
      fieldErrors?: Record<string, string>;
    };
    err.fieldErrors = data.fieldErrors;
    throw err;
  }
  return data;
}

export async function lookupOrderReceipt(params: {
  reference: string;
  token?: string;
  phone?: string;
}): Promise<Order> {
  const query = new URLSearchParams({ ref: params.reference });
  if (params.token) query.set('token', params.token);
  if (params.phone) query.set('phone', params.phone);

  const res = await fetch(`/api/orders/lookup?${query.toString()}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'تعذر العثور على تفاصيل الطلب.');
  }
  return data.order;
}

export async function fetchPublicExam(idOrSlug: string) {
  const res = await fetch(`/api/public/exams/${encodeURIComponent(idOrSlug)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'تعذر تحميل الاختبار.');
  return data;
}

export async function submitExamAttempt(
  examId: string,
  answers: Record<string, number>,
): Promise<{
  examId: string;
  score: number;
  total: number;
  percentage: number;
  results: Array<{
    questionId: string;
    selectedIndex: number;
    correctAnswerIndex: number;
    isCorrect: boolean;
    explanation: string;
  }>;
}> {
  const res = await fetch(`/api/tests/${encodeURIComponent(examId)}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ answers }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'تعذر تصحيح الاختبار.');
  return data;
}

export async function submitContactMessage(payload: {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}) {
  const res = await fetch('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'تعذر إرسال الرسالة.');
  return data;
}

export async function fetchAdminOrders(idToken: string): Promise<{
  orders: Array<Order & { syncedToFirestore?: boolean }>;
  reservedStock: Record<string, number>;
}> {
  const res = await fetch('/api/admin/orders', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'تعذر تحميل الطلبات.');
  return data;
}

export async function updateAdminOrderStatus(
  idToken: string,
  orderRef: string,
  payload: {
    orderStatus?: OrderStatus;
    paymentStatus?: PaymentStatus;
    internalNotes?: string;
  },
): Promise<{ order: Order; syncedToFirestore: boolean; previousOrderStatus: OrderStatus }> {
  const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderRef)}/status`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'تعذر تحديث حالة الطلب.');
  return {
    order: data.order,
    syncedToFirestore: Boolean(data.syncedToFirestore),
    previousOrderStatus: data.previousOrderStatus,
  };
}

function parseContentDispositionFileName(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const utf8Match = header.match(/filename\*=UTF-8''([^;\s]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].replace(/["']/g, ''));
    } catch {
      return utf8Match[1];
    }
  }
  const plainMatch = header.match(/filename="?([^";\n]+)"?/i);
  if (plainMatch?.[1]) {
    return plainMatch[1].trim();
  }
  return fallback;
}

export async function downloadDigitalAssetBlob(
  url: string,
  options?: { bearerToken?: string; fallbackFileName?: string },
): Promise<string> {
  const headers: Record<string, string> = {};
  if (options?.bearerToken) {
    headers.Authorization = `Bearer ${options.bearerToken}`;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || 'تعذر التحقق من استحقاق التحميل.');
  }

  const fileName = parseContentDispositionFileName(
    res.headers.get('Content-Disposition'),
    options?.fallbackFileName || 'bewaba-tarbia-asset.txt',
  );

  const blob = await res.blob();
  const dlUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = dlUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(dlUrl);
  return fileName;
}

export async function fetchAdminDigitalAssets(
  idToken: string,
): Promise<Array<DigitalAsset & { fileExists?: boolean }>> {
  const res = await fetch('/api/admin/digital-assets', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'تعذر تحميل الأصول الرقمية.');
  return data.assets ?? [];
}

export async function uploadAdminDigitalAssetFile(
  idToken: string,
  payload: { fileName: string; contentBase64?: string; textContent?: string },
): Promise<{ storagePath: string; sizeBytes?: number; fileType?: string }> {
  const res = await fetch('/api/admin/digital-assets/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'تعذر رفع الملف إلى الخادم.');
  return data;
}

export async function registerAdminDigitalAsset(idToken: string, asset: DigitalAsset): Promise<DigitalAsset> {
  const res = await fetch('/api/admin/digital-assets/register', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(asset),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'تعذر تسجيل بيانات الأصل الرقمي على الخادم.');
  return data.asset;
}

export async function deleteAdminDigitalAsset(idToken: string, assetId: string): Promise<void> {
  const res = await fetch(`/api/admin/digital-assets/${encodeURIComponent(assetId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'تعذر حذف الأصل الرقمي.');
}

export async function fetchAdminExamDocuments(idToken: string): Promise<ExamDocument[]> {
  const res = await fetch('/api/admin/exam-documents', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'تعذر تحميل وثائق الاختبارات.');
  return data.documents ?? [];
}

export async function uploadAdminExamPdf(
  idToken: string,
  payload: { fileName: string; contentBase64: string },
): Promise<{ storagePath: string; fileName: string; fileSizeBytes: number }> {
  const res = await fetch('/api/admin/exam-documents/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'تعذر رفع ملف PDF إلى الخادم.');
  return data;
}

export async function saveAdminExamDocumentOnServer(
  idToken: string,
  docPayload: ExamDocument,
): Promise<ExamDocument> {
  const res = await fetch('/api/admin/exam-documents/save', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(docPayload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'تعذر حفظ سجل الامتحان على الخادم.');
  return data.document;
}

export async function deleteAdminExamDocumentOnServer(idToken: string, docId: string): Promise<void> {
  const res = await fetch(`/api/admin/exam-documents/${encodeURIComponent(docId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'تعذر حذف سجل الامتحان.');
}

export async function triggerExamPdfDownload(
  url: string,
  options?: { bearerToken?: string; fallbackFileName?: string; directExternalUrl?: string | null },
): Promise<string> {
  if (options?.directExternalUrl) {
    const a = document.createElement('a');
    a.href = options.directExternalUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.download = options.fallbackFileName || 'exam-document.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    return options.fallbackFileName || 'exam-document.pdf';
  }
  return downloadDigitalAssetBlob(url, {
    bearerToken: options?.bearerToken,
    fallbackFileName: options?.fallbackFileName || 'exam-document.pdf',
  });
}


