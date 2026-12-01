import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Download, FileText, Lock, Plus } from 'lucide-react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { EmptyState, LoadingState } from '../../components/common/StateViews';
import { DigitalPdfReaderModal } from '../../components/library/DigitalPdfReaderModal';
import { useAuth } from '../../context/AuthContext';
import { useCatalog } from '../../context/CatalogContext';
import {
  buildDigitalAssetActionUrls,
  filterDigitalAssets,
  isPdfDigitalAsset,
  sanitizeDigitalAssetDownloadName,
} from '../../lib/digital-library';
import { formatFileSizeAr } from '../../lib/exam-documents';
import { applySeoMetadata } from '../../lib/seo';
import { downloadDigitalAssetBlob } from '../../services/api.service';
import { TARGET_ROLES, type DigitalAsset } from '../../types/domain';

interface ReaderState {
  asset: DigitalAsset;
  inlineUrl: string;
  downloadUrl: string;
}

export function DigitalLibraryPage() {
  const { isAdmin } = useAuth();
  const { digitalLibrary, products, loading, refreshCatalog } = useCatalog();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [policyFilter, setPolicyFilter] = useState<'all' | 'free' | 'paid_verified'>('all');

  const [readerState, setReaderState] = useState<ReaderState | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [unlockAsset, setUnlockAsset] = useState<DigitalAsset | null>(null);
  const [orderRef, setOrderRef] = useState('');
  const [phone, setPhone] = useState('');
  const [confirmationToken, setConfirmationToken] = useState('');
  const [verifyingAction, setVerifyingAction] = useState<'read' | 'download' | null>(null);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  useEffect(() => {
    applySeoMetadata({
      title: 'المكتبة الرقمية التربوية (كتب PDF) — بوابة التربية',
      description: 'تصفح واقرأ وحمّل كتب ومراجع PDF مجانية وحقائب رقمية محمية لمسابقات التوظيف والترقية والتشريع المدرسي.',
    });
  }, []);

  const filtered = useMemo(
    () =>
      filterDigitalAssets(digitalLibrary, {
        search,
        role: roleFilter,
        policy: policyFilter,
      }),
    [digitalLibrary, search, roleFilter, policyFilter],
  );

  const handleOpenFreeReader = (asset: DigitalAsset) => {
    setActionError(null);
    const urls = buildDigitalAssetActionUrls(asset.id);
    setReaderState({
      asset,
      inlineUrl: urls.inlineUrl,
      downloadUrl: urls.downloadUrl,
    });
  };

  const handleFreeDownload = async (asset: DigitalAsset) => {
    setActionError(null);
    setDownloadingId(asset.id);
    try {
      const urls = buildDigitalAssetActionUrls(asset.id);
      const fallbackFileName = sanitizeDigitalAssetDownloadName(
        asset.title,
        asset.storagePath,
        asset.fileType,
        asset.sourceType,
        asset.externalUrl,
      );
      await downloadDigitalAssetBlob(urls.downloadUrl, { fallbackFileName });
      await refreshCatalog();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر تحميل الكتاب حالياً.');
    } finally {
      setDownloadingId(null);
    }
  };

  const verifyPaidAndRun = async (mode: 'read' | 'download') => {
    if (!unlockAsset) return;
    setUnlockError(null);
    const cleanRef = orderRef.trim().toUpperCase();
    const cleanPhone = phone.trim();
    const cleanToken = confirmationToken.trim();
    if (!cleanRef || (!cleanPhone && !cleanToken)) {
      setUnlockError('يرجى إدخال مرجع الطلب ورقم الهاتف أو رمز التأكيد.');
      return;
    }

    const urls = buildDigitalAssetActionUrls(unlockAsset.id, {
      orderRef: cleanRef,
      phone: cleanPhone,
      token: cleanToken,
    });

    setVerifyingAction(mode);
    try {
      if (mode === 'download') {
        const fallbackFileName = sanitizeDigitalAssetDownloadName(
          unlockAsset.title,
          unlockAsset.storagePath,
          unlockAsset.fileType,
          unlockAsset.sourceType,
          unlockAsset.externalUrl,
        );
        await downloadDigitalAssetBlob(urls.downloadUrl, { fallbackFileName });
        setUnlockAsset(null);
        await refreshCatalog();
      } else {
        // Verify entitlement cleanly before opening the integrated PDF reader
        const checkRes = await fetch(urls.inlineUrl, { method: 'GET' });
        if (!checkRes.ok) {
          const errBody = await checkRes.json().catch(() => ({}));
          throw new Error(errBody.error || 'تعذر التحقق من استحقاق قراءة الكتاب.');
        }
        const targetAsset = unlockAsset;
        setUnlockAsset(null);
        setReaderState({
          asset: targetAsset,
          inlineUrl: urls.inlineUrl,
          downloadUrl: urls.downloadUrl,
        });
      }
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'تعذر التحقق من استحقاق الملف.');
    } finally {
      setVerifyingAction(null);
    }
  };

  if (loading && digitalLibrary.length === 0) {
    return <LoadingState message="جاري تحميل كتب المكتبة الرقمية..." />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ label: 'المكتبة الرقمية' }]} />

      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] mb-2">
            المكتبة الرقمية التربوية
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            كتب ومراجع بصيغة PDF متاحة للقراءة المباشرة داخل الموقع والتحميل المجاني، إلى جانب الحقائب
            الرقمية المدفوعة والمحمية عبر التحقق من الطلب.
          </p>
        </div>

        {isAdmin && (
          <Link
            to="/admin/digital-assets"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#006233] text-white text-xs font-bold rounded-lg hover:bg-[#004d28] transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            إضافة أو إدارة كتب PDF
          </Link>
        )}
      </div>

      {actionError && (
        <div
          role="alert"
          className="mb-6 bg-red-50 border border-red-200 text-[#D21034] rounded-xl p-4 text-sm font-medium"
        >
          {actionError}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 mb-8 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2">
          <label htmlFor="lib-search" className="block text-xs font-medium text-slate-600 mb-1">
            البحث في المكتبة الرقمية
          </label>
          <input
            id="lib-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="عنوان الكتاب أو المادة أو الرتبة..."
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="lib-role" className="block text-xs font-medium text-slate-600 mb-1">
            الرتبة المهنية
          </label>
          <select
            id="lib-role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
          >
            <option value="">كل الرتب</option>
            {TARGET_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="lib-policy" className="block text-xs font-medium text-slate-600 mb-1">
            نوع الوصول
          </label>
          <select
            id="lib-policy"
            value={policyFilter}
            onChange={(e) => setPolicyFilter(e.target.value as 'all' | 'free' | 'paid_verified')}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
          >
            <option value="all">الكل</option>
            <option value="free">مجاني مفتوح</option>
            <option value="paid_verified">مدفوع (بتأكيد الطلب)</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="لا توجد كتب أو ملفات مطابقة"
          description="جرّب تغيير معايير البحث أو نوع الوصول."
          actionLabel="عرض جميع المواد"
          onAction={() => {
            setSearch('');
            setRoleFilter('');
            setPolicyFilter('all');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((asset) => {
            const linkedProduct = asset.productId
              ? products.find((p) => p.id === asset.productId)
              : undefined;
            const isFree = asset.accessPolicy === 'free';
            const pdfBook = isPdfDigitalAsset(asset);
            const isDownloadingThis = downloadingId === asset.id;

            return (
              <article
                key={`${asset.id}-${asset.productId ?? 'free'}`}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between hover:border-[#123B5D]/40 transition-colors"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                      <span>{asset.targetRole}</span>
                      <span aria-hidden="true">·</span>
                      <span>{asset.subject}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-[#123B5D] text-[11px] font-bold">
                        <FileText className="w-3 h-3 text-[#D21034]" aria-hidden="true" />
                        {pdfBook ? 'PDF' : asset.fileType}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          isFree
                            ? 'bg-emerald-50 text-[#006233]'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {isFree ? 'مجاني' : 'مدفوع ومؤمن'}
                      </span>
                    </div>
                  </div>

                  <h2 className="text-lg font-bold text-[#123B5D] mb-2 leading-snug">
                    {asset.title}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed mb-4">{asset.description}</p>
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
                    <div className="flex flex-wrap items-center gap-2">
                      {asset.fileSizeBytes ? (
                        <span>الحجم: {formatFileSizeAr(asset.fileSizeBytes)}</span>
                      ) : null}
                      {asset.pageCount ? (
                        <>
                          {asset.fileSizeBytes ? <span aria-hidden="true">·</span> : null}
                          <span>{asset.pageCount} صفحات</span>
                        </>
                      ) : null}
                      {!asset.fileSizeBytes && !asset.pageCount ? (
                        <span>{asset.fileType}</span>
                      ) : null}
                    </div>
                    {asset.downloadCount > 0 && (
                      <span>التحميلات: {asset.downloadCount}</span>
                    )}
                  </div>

                  {isFree ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenFreeReader(asset)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] transition-colors"
                      >
                        <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                        {pdfBook ? 'قراءة PDF' : 'قراءة الملف'}
                      </button>
                      <button
                        type="button"
                        disabled={isDownloadingThis}
                        onClick={() => void handleFreeDownload(asset)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#006233] text-white text-xs font-bold rounded-lg hover:bg-[#004d28] transition-colors disabled:opacity-60"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        {isDownloadingThis ? 'جاري التحميل...' : pdfBook ? 'تحميل PDF' : 'تحميل مجاني'}
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      {linkedProduct && (
                        <Link
                          to={`/books/${linkedProduct.slug}`}
                          className="px-3.5 py-2 border border-slate-300 text-slate-700 text-xs font-bold rounded-lg hover:border-[#123B5D]"
                        >
                          تفاصيل الكتاب
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setUnlockAsset(asset);
                          setUnlockError(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740]"
                      >
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        قراءة وتحميل برقم الطلب
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Paid Entitlement Verification Modal */}
      {unlockAsset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unlock-dialog-title"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setUnlockAsset(null);
          }}
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <h2 id="unlock-dialog-title" className="text-lg font-extrabold text-[#123B5D] mb-2">
              التحقق من استحقاق قراءة وتحميل الكتاب
            </h2>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              لفتح <strong>{unlockAsset.title}</strong> للقراءة أو التحميل، أدخل مرجع الطلب ورقم
              الهاتف المرتبط به (يتطلب أن يكون الدفع مؤكداً من الإدارة).
            </p>

            {unlockError && (
              <p
                role="alert"
                className="text-xs text-[#D21034] bg-red-50 border border-red-200 rounded-lg p-3 mb-4"
              >
                {unlockError}
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void verifyPaidAndRun('read');
              }}
              className="space-y-4"
            >
              <div>
                <label htmlFor="unlock-ref" className="block text-xs font-bold text-slate-700 mb-1">
                  مرجع الطلب
                </label>
                <input
                  id="unlock-ref"
                  type="text"
                  dir="ltr"
                  required
                  value={orderRef}
                  onChange={(e) => setOrderRef(e.target.value)}
                  placeholder="BT-2026-XXXXXX"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-left font-mono"
                />
              </div>
              <div>
                <label htmlFor="unlock-phone" className="block text-xs font-bold text-slate-700 mb-1">
                  رقم الهاتف المرتبط بالطلب
                </label>
                <input
                  id="unlock-phone"
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0550123456"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-left tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="unlock-token" className="block text-xs font-bold text-slate-700 mb-1">
                  أو رمز التأكيد (إن وُجد في رابط الوصل)
                </label>
                <input
                  id="unlock-token"
                  type="text"
                  dir="ltr"
                  value={confirmationToken}
                  onChange={(e) => setConfirmationToken(e.target.value)}
                  placeholder="اختياري إذا أدخلت رقم الهاتف"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-left font-mono"
                />
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUnlockAsset(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={verifyingAction !== null}
                  onClick={() => void verifyPaidAndRun('download')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#006233] text-white text-xs font-bold rounded-lg hover:bg-[#004d28] disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  {verifyingAction === 'download' ? 'جاري التحميل...' : 'تحقق وتحميل PDF'}
                </button>
                <button
                  type="submit"
                  disabled={verifyingAction !== null}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] disabled:opacity-60"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  {verifyingAction === 'read' ? 'جاري الفتح...' : 'تحقق وقراءة الآن'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Integrated On-Site PDF / Book Reader Modal */}
      {readerState && (
        <DigitalPdfReaderModal
          asset={readerState.asset}
          inlineUrl={readerState.inlineUrl}
          downloadUrl={readerState.downloadUrl}
          onClose={() => setReaderState(null)}
          onDownloaded={() => {
            void refreshCatalog();
          }}
        />
      )}
    </div>
  );
}
