import type { AdSenseConfig, AdSenseFormat } from '../types/domain.ts';

export const DEFAULT_ADSENSE_CONFIG: AdSenseConfig = {
  enabled: false,
  clientId: '',
  testMode: false,
  bottomAd: {
    enabled: false,
    slotId: '',
    format: 'horizontal',
    label: 'إعلان',
  },
  sidebarAd: {
    enabled: false,
    slotId: '',
    format: 'vertical',
    position: 'left',
    label: 'إعلان',
  },
};

const ADSENSE_CLIENT_REGEX = /^ca-pub-\d{10,20}$/;
const ADSENSE_SLOT_REGEX = /^\d{6,20}$/;
const VALID_FORMATS = new Set<AdSenseFormat>(['auto', 'horizontal', 'vertical', 'rectangle']);

export function normalizeAdSenseClientId(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^pub-\d{10,20}$/i.test(trimmed)) {
    return `ca-${trimmed.toLowerCase()}`;
  }
  if (/^ca-pub-\d{10,20}$/i.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return trimmed;
}

export function normalizeAdSenseSlotId(raw: string): string {
  return raw.replace(/\s+/g, '').trim();
}

export function isValidAdSenseClientId(clientId: string): boolean {
  if (!clientId.trim()) return false;
  return ADSENSE_CLIENT_REGEX.test(normalizeAdSenseClientId(clientId));
}

export function isValidAdSenseSlotId(slotId: string): boolean {
  if (!slotId.trim()) return false;
  return ADSENSE_SLOT_REGEX.test(normalizeAdSenseSlotId(slotId));
}

export function normalizeAdSenseConfig(raw?: Partial<AdSenseConfig> | null): AdSenseConfig {
  const bottomFormat = raw?.bottomAd?.format && VALID_FORMATS.has(raw.bottomAd.format)
    ? raw.bottomAd.format
    : 'horizontal';
  const sidebarFormat = raw?.sidebarAd?.format && VALID_FORMATS.has(raw.sidebarAd.format)
    ? raw.sidebarAd.format
    : 'vertical';

  return {
    enabled: Boolean(raw?.enabled),
    clientId: normalizeAdSenseClientId(raw?.clientId ?? ''),
    testMode: Boolean(raw?.testMode),
    bottomAd: {
      enabled: Boolean(raw?.bottomAd?.enabled),
      slotId: normalizeAdSenseSlotId(raw?.bottomAd?.slotId ?? ''),
      format: bottomFormat,
      label: (raw?.bottomAd?.label ?? 'إعلان').trim().slice(0, 40) || 'إعلان',
    },
    sidebarAd: {
      enabled: Boolean(raw?.sidebarAd?.enabled),
      slotId: normalizeAdSenseSlotId(raw?.sidebarAd?.slotId ?? ''),
      format: sidebarFormat,
      position: raw?.sidebarAd?.position === 'right' ? 'right' : 'left',
      label: (raw?.sidebarAd?.label ?? 'إعلان').trim().slice(0, 40) || 'إعلان',
    },
  };
}

export function validateAdSenseConfig(raw: Partial<AdSenseConfig>): { valid: true; normalized: AdSenseConfig } | { valid: false; error: string } {
  const normalized = normalizeAdSenseConfig(raw);
  if (!normalized.enabled) {
    return { valid: true, normalized };
  }

  if (!isValidAdSenseClientId(normalized.clientId)) {
    return {
      valid: false,
      error: 'يرجى إدخال معرف الناشر Google AdSense بصيغة صحيحة (مثال: ca-pub-1234567890123456).',
    };
  }

  if (normalized.bottomAd.enabled && !normalized.testMode && !isValidAdSenseSlotId(normalized.bottomAd.slotId)) {
    return {
      valid: false,
      error: 'يرجى إدخال معرف الوحدة الإعلانية (Ad Slot ID) لإعلان أسفل الصفحة (أرقام فقط).',
    };
  }

  if (normalized.bottomAd.slotId && !isValidAdSenseSlotId(normalized.bottomAd.slotId)) {
    return {
      valid: false,
      error: 'معرف الوحدة الإعلانية لإعلان أسفل الصفحة يجب أن يتكون من 6 إلى 20 رقماً.',
    };
  }

  if (normalized.sidebarAd.enabled && !normalized.testMode && !isValidAdSenseSlotId(normalized.sidebarAd.slotId)) {
    return {
      valid: false,
      error: 'يرجى إدخال معرف الوحدة الإعلانية (Ad Slot ID) للإعلان الجانبي (أرقام فقط).',
    };
  }

  if (normalized.sidebarAd.slotId && !isValidAdSenseSlotId(normalized.sidebarAd.slotId)) {
    return {
      valid: false,
      error: 'معرف الوحدة الإعلانية للإعلان الجانبي يجب أن يتكون من 6 إلى 20 رقماً.',
    };
  }

  return { valid: true, normalized };
}

export function shouldRenderAdSenseOnRoute(pathname: string): boolean {
  const normalizedPath = pathname.trim().toLowerCase();
  const excludedPrefixes = ['/admin', '/cart', '/checkout', '/order-success', '/track-order'];
  return !excludedPrefixes.some(
    (prefix) => normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`),
  );
}

export function canRenderAdSenseSlot(
  config: AdSenseConfig,
  slot: { enabled: boolean; slotId: string },
): boolean {
  if (!config.enabled || !slot.enabled) return false;
  if (config.testMode) return true;
  return isValidAdSenseClientId(config.clientId) && isValidAdSenseSlotId(slot.slotId);
}
