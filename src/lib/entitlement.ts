import type { DigitalAsset, Order } from '../types/domain.ts';

export type EntitlementResult =
  | { allowed: true; reason: 'admin' | 'free' | 'paid_verified' }
  | { allowed: false; status: 403 | 404; error: string };

export function verifyDigitalAssetEntitlement(params: {
  asset: DigitalAsset | null | undefined;
  order?: Order | null;
  identityMatched?: boolean;
  isAdmin?: boolean;
}): EntitlementResult {
  const { asset, order, identityMatched = false, isAdmin = false } = params;

  if (!asset || !asset.active) {
    return {
      allowed: false,
      status: 404,
      error: 'الملف الرقمي غير متوفر أو غير مفعل حالياً.',
    };
  }

  if (isAdmin) {
    return { allowed: true, reason: 'admin' };
  }

  if (asset.accessPolicy === 'free') {
    return { allowed: true, reason: 'free' };
  }

  if (!order || !identityMatched) {
    return {
      allowed: false,
      status: 403,
      error: 'هذا الملف الرقمي محمي. يرجى إدخال مرجع الطلب ورقم الهاتف أو رمز التأكيد الصحيح.',
    };
  }

  if (order.orderStatus === 'cancelled') {
    return {
      allowed: false,
      status: 403,
      error: 'تم إلغاء هذا الطلب ولا يتيح الوصول إلى الملفات الرقمية.',
    };
  }

  const paymentVerified = order.paymentStatus === 'verified' || order.paymentStatus === 'paid';
  if (!paymentVerified) {
    return {
      allowed: false,
      status: 403,
      error: 'الوصول للملف يتطلب تأكيد الدفع من طرف إدارة المنصة أولاً.',
    };
  }

  const ownsAsset = order.items.some(
    (it) => it.digitalAssetId === asset.id || (Boolean(asset.productId) && it.productId === asset.productId),
  );

  if (!ownsAsset) {
    return {
      allowed: false,
      status: 403,
      error: 'هذا الطلب لا يتضمن استحقاقاً للملف الرقمي المطلوب.',
    };
  }

  return { allowed: true, reason: 'paid_verified' };
}
