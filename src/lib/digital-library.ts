import type { DigitalAsset, DigitalAssetSourceType } from '../types/domain.ts';
import { extractGoogleDriveFileId, isSafeExternalHttpUrl } from './exam-documents.ts';

export const LEGACY_SEED_ASSET_UPGRADES: Record<
  string,
  { legacyStoragePath: string; pdfStoragePath: string; pageCount: number }
> = {
  'asset-free-law-summary': {
    legacyStoragePath: 'free-law-summary.txt',
    pdfStoragePath: 'free-law-summary.pdf',
    pageCount: 3,
  },
  'asset-free-lesson-plan-template': {
    legacyStoragePath: 'free-lesson-plan-template.txt',
    pdfStoragePath: 'free-lesson-plan-template.pdf',
    pageCount: 2,
  },
  'asset-paid-legislation': {
    legacyStoragePath: 'paid-legislation-pack.txt',
    pdfStoragePath: 'paid-legislation-pack.pdf',
    pageCount: 3,
  },
  'asset-paid-finance': {
    legacyStoragePath: 'paid-finance-annexes.txt',
    pdfStoragePath: 'paid-finance-annexes.pdf',
    pageCount: 3,
  },
  'asset-paid-secondary-pedagogy': {
    legacyStoragePath: 'paid-secondary-pedagogy.txt',
    pdfStoragePath: 'paid-secondary-pedagogy.pdf',
    pageCount: 2,
  },
};

export function upgradeLegacySeedAsset(asset: DigitalAsset): DigitalAsset {
  const upgrade = LEGACY_SEED_ASSET_UPGRADES[asset.id];
  if (!upgrade) return asset;
  const currentPath = (asset.storagePath ?? '').trim();
  if (currentPath && currentPath !== upgrade.legacyStoragePath) {
    return asset;
  }
  return {
    ...asset,
    fileType: 'PDF',
    storagePath: upgrade.pdfStoragePath,
    sourceType: asset.sourceType ?? 'local',
    pageCount: asset.pageCount ?? upgrade.pageCount,
    isPdf: true,
  };
}

export function inferAssetExtension(
  storagePath?: string,
  fileType?: string,
  sourceType?: DigitalAssetSourceType,
  externalUrl?: string,
): string {
  const pathStr = (storagePath ?? '').trim().toLowerCase();
  const extMatch = pathStr.match(/\.([a-z0-9]{2,6})$/);
  if (extMatch?.[1]) {
    return `.${extMatch[1]}`;
  }
  if (sourceType === 'google_drive') {
    return '.pdf';
  }
  if (externalUrl) {
    try {
      const parsed = new URL(externalUrl);
      const urlExtMatch = parsed.pathname.toLowerCase().match(/\.([a-z0-9]{2,6})$/);
      if (urlExtMatch?.[1]) return `.${urlExtMatch[1]}`;
    } catch {
      // ignore invalid external url
    }
  }
  const typeUpper = (fileType ?? '').toUpperCase();
  if (typeUpper.includes('PDF')) return '.pdf';
  if (typeUpper.includes('DOCX')) return '.docx';
  if (typeUpper.includes('DOC')) return '.doc';
  if (typeUpper.includes('EPUB')) return '.epub';
  if (typeUpper.includes('ZIP')) return '.zip';
  if (typeUpper.includes('MD')) return '.md';
  if (typeUpper.includes('CSV')) return '.csv';
  if (typeUpper.includes('TXT')) return '.txt';
  return '.pdf';
}

export function isPdfDigitalAsset(
  asset: Pick<DigitalAsset, 'fileType' | 'storagePath' | 'sourceType' | 'externalUrl' | 'isPdf'>,
): boolean {
  if (typeof asset.isPdf === 'boolean') return asset.isPdf;
  if (asset.sourceType === 'google_drive') return true;
  const storage = (asset.storagePath ?? '').trim().toLowerCase();
  if (storage.endsWith('.pdf')) return true;
  if (storage && /\.(txt|md|docx|doc|epub|zip|csv)$/.test(storage)) return false;
  if ((asset.fileType ?? '').toUpperCase().includes('PDF')) return true;
  if (asset.externalUrl && asset.externalUrl.toLowerCase().split('?')[0].endsWith('.pdf')) return true;
  return false;
}

export function sanitizeDigitalAssetDownloadName(
  title: string,
  storagePath?: string,
  fileType?: string,
  sourceType?: DigitalAssetSourceType,
  externalUrl?: string,
): string {
  const ext = inferAssetExtension(storagePath, fileType, sourceType, externalUrl);
  const cleanedTitle = title
    .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 95);

  if (cleanedTitle.length >= 3) {
    return `${cleanedTitle}${ext}`;
  }
  const base = (storagePath || `bewaba-book${ext}`)
    .replace(/[\\/:*?"<>|\r\n]+/g, '-')
    .replace(/\.[a-z0-9]{2,6}$/i, '');
  return `${base || 'bewaba-book'}${ext}`;
}

export interface DigitalAssetFilterInput {
  search?: string;
  role?: string;
  policy?: 'all' | 'free' | 'paid_verified';
  pdfOnly?: boolean;
}

export function filterDigitalAssets(
  assets: DigitalAsset[],
  filters: DigitalAssetFilterInput,
): DigitalAsset[] {
  const q = (filters.search ?? '').trim().toLowerCase();
  return assets.filter((item) => {
    if (!item.active) return false;
    if (filters.role && item.targetRole !== filters.role) return false;
    if (filters.policy && filters.policy !== 'all' && item.accessPolicy !== filters.policy) return false;
    if (filters.pdfOnly && !isPdfDigitalAsset(item)) return false;
    if (q) {
      const hay = `${item.title} ${item.description} ${item.subject} ${item.targetRole} ${item.fileType}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function buildDigitalAssetActionUrls(
  assetId: string,
  credentials?: { orderRef?: string; phone?: string; token?: string },
): { inlineUrl: string; downloadUrl: string } {
  const base = `/api/digital-assets/${encodeURIComponent(assetId)}/download`;
  const inlineParams = new URLSearchParams({ disposition: 'inline' });
  const downloadParams = new URLSearchParams();

  if (credentials?.orderRef?.trim()) {
    const cleanRef = credentials.orderRef.trim().toUpperCase();
    inlineParams.set('orderRef', cleanRef);
    downloadParams.set('orderRef', cleanRef);
  }
  if (credentials?.phone?.trim()) {
    inlineParams.set('phone', credentials.phone.trim());
    downloadParams.set('phone', credentials.phone.trim());
  }
  if (credentials?.token?.trim()) {
    inlineParams.set('token', credentials.token.trim());
    downloadParams.set('token', credentials.token.trim());
  }

  const dlQuery = downloadParams.toString();
  return {
    inlineUrl: `${base}?${inlineParams.toString()}`,
    downloadUrl: dlQuery ? `${base}?${dlQuery}` : base,
  };
}

export function validateDigitalAssetExternalSource(
  sourceType: DigitalAssetSourceType,
  externalUrl?: string,
): { valid: true; driveFileId?: string } | { valid: false; error: string } {
  if (sourceType === 'local') return { valid: true };
  const cleanUrl = (externalUrl ?? '').trim();
  if (!cleanUrl) {
    return { valid: false, error: 'يرجى إدخال رابط ملف PDF صالح.' };
  }
  if (sourceType === 'google_drive') {
    const driveId = extractGoogleDriveFileId(cleanUrl);
    if (!driveId) {
      return {
        valid: false,
        error: 'رابط Google Drive غير صالح. تأكد من نسخ رابط مشاركة الملف الكامل من Drive.',
      };
    }
    return { valid: true, driveFileId: driveId };
  }
  if (!isSafeExternalHttpUrl(cleanUrl)) {
    return { valid: false, error: 'الرابط الخارجي غير صالح أو غير مسموح لأسباب أمنية.' };
  }
  return { valid: true };
}
