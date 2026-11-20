import type {
  AvailabilityStatus,
  DeliveryConfig,
  OrderItemSnapshot,
  Product,
  Promotion,
} from '../types/domain.ts';

export function computeAvailability(product: Pick<Product, 'format' | 'stockQuantity'>): AvailabilityStatus {
  if (product.format === 'digital') {
    return 'digital_instant';
  }
  if (product.stockQuantity <= 0) {
    return 'out_of_stock';
  }
  if (product.stockQuantity <= 5) {
    return 'low_stock';
  }
  return 'in_stock';
}

export function isPromotionCurrentlyActive(promo: Promotion, nowMs = Date.now()): boolean {
  if (!promo.active) return false;
  if (promo.startAt) {
    const startMs = Date.parse(promo.startAt);
    if (!Number.isNaN(startMs) && nowMs < startMs) return false;
  }
  if (promo.endAt) {
    const endMs = Date.parse(promo.endAt);
    if (!Number.isNaN(endMs) && nowMs > endMs) return false;
  }
  return true;
}

export function getDiscountedUnitPrice(
  product: Pick<Product, 'id' | 'price'>,
  promotions: Promotion[],
  nowMs = Date.now(),
): { finalPrice: number; discountPerUnit: number; appliedPromoTitle?: string } {
  let bestPrice = product.price;
  let appliedPromoTitle: string | undefined;

  for (const promo of promotions) {
    if (!isPromotionCurrentlyActive(promo, nowMs)) continue;
    const appliesToProduct =
      !promo.productIds || promo.productIds.length === 0 || promo.productIds.includes(product.id);
    if (!appliesToProduct) continue;

    let candidate = product.price;
    if (promo.discountType === 'percentage') {
      const pct = Math.min(Math.max(promo.discountValue, 0), 90);
      candidate = Math.round(product.price * (1 - pct / 100));
    } else if (promo.discountType === 'fixed_dzd') {
      candidate = Math.max(0, Math.round(product.price - promo.discountValue));
    }

    if (candidate < bestPrice) {
      bestPrice = candidate;
      appliedPromoTitle = promo.title;
    }
  }

  return {
    finalPrice: bestPrice,
    discountPerUnit: Math.max(0, product.price - bestPrice),
    appliedPromoTitle,
  };
}

export interface ServerOrderCalculation {
  items: OrderItemSnapshot[];
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  totalAmount: number;
  requiresPhysicalDelivery: boolean;
  hasDigitalItems: boolean;
  wilayaName: string;
}

export function calculateTrustedOrderTotals(params: {
  requestedItems: Array<{ productId: string; quantity: number }>;
  catalogProducts: Product[];
  activePromotions: Promotion[];
  deliveryConfig: DeliveryConfig;
  wilayaCode: string;
  deliveryType: 'home' | 'stop_desk';
  reservedStockByProductId?: Record<string, number>;
  nowMs?: number;
}): { ok: true; data: ServerOrderCalculation } | { ok: false; error: string } {
  const {
    requestedItems,
    catalogProducts,
    activePromotions,
    deliveryConfig,
    wilayaCode,
    deliveryType,
    reservedStockByProductId = {},
    nowMs = Date.now(),
  } = params;

  const productMap = new Map(catalogProducts.map((p) => [p.id, p]));
  const aggregatedQuantities = new Map<string, number>();

  for (const reqItem of requestedItems) {
    aggregatedQuantities.set(
      reqItem.productId,
      (aggregatedQuantities.get(reqItem.productId) ?? 0) + reqItem.quantity,
    );
  }

  const snapshots: OrderItemSnapshot[] = [];
  let subtotal = 0;
  let discountAmount = 0;
  let requiresPhysicalDelivery = false;
  let hasDigitalItems = false;

  for (const [productId, quantity] of aggregatedQuantities.entries()) {
    const product = productMap.get(productId);
    if (!product || !product.isPublished) {
      return { ok: false, error: `المنتج المطلوب غير متاح أو غير منشور (${productId}).` };
    }

    if (product.format === 'physical' || product.format === 'bundle') {
      requiresPhysicalDelivery = true;
      const reserved = reservedStockByProductId[product.id] ?? 0;
      const effectiveStock = Math.max(0, product.stockQuantity - reserved);
      if (effectiveStock < quantity) {
        return {
          ok: false,
          error: `الكمية المطلوبة من "${product.title}" غير متوفرة حالياً (المتاح: ${effectiveStock}).`,
        };
      }
    }

    if (product.format === 'digital' || product.format === 'bundle') {
      hasDigitalItems = true;
    }

    const { finalPrice, discountPerUnit } = getDiscountedUnitPrice(product, activePromotions, nowMs);
    const lineTotal = finalPrice * quantity;
    subtotal += lineTotal;
    discountAmount += discountPerUnit * quantity;

    snapshots.push({
      productId: product.id,
      title: product.title,
      slug: product.slug,
      format: product.format,
      unitPrice: finalPrice,
      originalUnitPrice: product.price,
      quantity,
      lineTotal,
      ...(product.digitalAssetId ? { digitalAssetId: product.digitalAssetId } : {}),
      ...(product.format === 'digital' || product.format === 'bundle' ? { digitalFulfilled: false } : {}),
    });
  }

  const wilayaRule = deliveryConfig.wilayas.find((w) => w.code === wilayaCode);
  if (!wilayaRule) {
    return { ok: false, error: 'الولاية المحددة غير صالحة.' };
  }

  let deliveryFee = 0;
  if (requiresPhysicalDelivery) {
    if (!deliveryConfig.enabled) {
      return {
        ok: false,
        error: deliveryConfig.temporaryPauseMessage || 'خدمة التوصيل متوقفة مؤقتاً.',
      };
    }
    if (!wilayaRule.isAvailable) {
      return {
        ok: false,
        error: `التوصيل إلى ولاية ${wilayaRule.nameAr} متوقف مؤقتاً حالياً.`,
      };
    }
    deliveryFee = deliveryType === 'stop_desk' ? wilayaRule.stopDeskFee : wilayaRule.homeDeliveryFee;
  }

  const totalAmount = subtotal + deliveryFee;

  return {
    ok: true,
    data: {
      items: snapshots,
      subtotal,
      discountAmount,
      deliveryFee,
      totalAmount,
      requiresPhysicalDelivery,
      hasDigitalItems,
      wilayaName: wilayaRule.nameAr,
    },
  };
}

export function formatDzd(amount: number): string {
  return `${new Intl.NumberFormat('fr-DZ').format(Math.round(amount))} دج`;
}
