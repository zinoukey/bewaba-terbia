import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Lock } from 'lucide-react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { EmptyState, LoadingState } from '../../components/common/StateViews';
import { useCatalog } from '../../context/CatalogContext';
import { applySeoMetadata } from '../../lib/seo';
import { downloadDigitalAssetBlob } from '../../services/api.service';
import { TARGET_ROLES, type DigitalAsset } from '../../types/domain';

export function DigitalLibraryPage() {
  const { digitalLibrary, products, loading, refreshCatalog } = useCatalog();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [policyFilter, setPolicyFilter] = useState<'all' | 'free' | 'paid_verified'>('all');
  const [unlockAsset, setUnlockAsset] = useState<DigitalAsset | null>(null);
  const [orderRef, setOrderRef] = useState('');
  const [phone, setPhone] = useState('');
  const [confirmationToken, setConfirmationToken] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  useEffect(() => {
    applySeoMetadata({
      title: 'المكتبة الرقمية التربوية — بوابة التربية',
      description: 'موارد مجانية وحقائب رقمية محمية لمسابقات التوظيف والترقية والتشريع المدرسي.',
    });
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return digitalLibrary.filter((item) => {
      if (roleFilter && item.targetRole !== roleFilter) return false;
      if (policyFilter !== 'all' && item.accessPolicy !== policyFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.subject} ${item.targetRole}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [digitalLibrary, search, roleFilter, policyFilter]);

  const handlePaidDownload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockAsset) return;
    setUnlockError(null);
    const cleanRef = orderRef.trim().toUpperCase();
    const cleanPhone = phone.trim();
    const cleanToken = confirmationToken.trim();
    if (!cleanRef || (!cleanPhone && !cleanToken)) {
      setUnlockError('يرجى إدخال مرجع الطلب ورقم الهاتف أو رمز التأكيد.');
      return;
    }

    const params = new URLSearchParams({ orderRef: cleanRef });
    if (cleanPhone) params.set('phone', cleanPhone);
    if (cleanToken) params.set('token', cleanToken);
    const url = `/api/digital-assets/${encodeURIComponent(unlockAsset.id)}/download?${params.toString()}`;

    setDownloading(true);
    try {
      await downloadDigitalAssetBlob(url, {
        fallbackFileName: `${unlockAsset.id}.txt`,
      });
      setUnlockAsset(null);
      await refreshCatalog();
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'تعذر التحقق من استحقاق التحميل.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading && digitalLibrary.length === 0) {
    return <LoadingState message="جاري تحميل المكتبة الرقمية..." />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ label: 'المكتبة الرقمية' }]} />

      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] mb-2">
          المكتبة الرقمية التربوية
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          ملخصات مفتوحة مجانية للتحميل المباشر، ومواد رقمية مدفوعة محمية عبر التحقق من الطلب على
          الخادم.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 mb-8 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2">
          <label htmlFor="lib-search" className="block text-xs font-medium text-slate-600 mb-1">
            البحث في المكتبة
          </label>
          <input
            id="lib-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="عنوان الملف أو المادة..."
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
          title="لا توجد ملفات مطابقة"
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

            return (
              <article
                key={`${asset.id}-${asset.productId ?? 'free'}`}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs text-slate-500 mb-2">
                    <span>{asset.targetRole}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{asset.subject}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className={isFree ? 'text-[#006233] font-semibold' : 'text-[#D9A441] font-semibold'}>
                      {isFree ? 'مجاني' : 'مدفوع ومؤمن'}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-[#123B5D] mb-2">{asset.title}</h2>
                  <p className="text-sm text-slate-600 leading-relaxed mb-5">{asset.description}</p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">{asset.fileType}</span>
                  {isFree ? (
                    <a
                      href={`/api/digital-assets/${encodeURIComponent(asset.id)}/download`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#006233] text-white text-xs font-bold rounded-lg hover:bg-[#004d28] transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      تحميل مجاني
                    </a>
                  ) : (
                    <div className="flex items-center gap-2">
                      {linkedProduct && (
                        <Link
                          to={`/books/${linkedProduct.slug}`}
                          className="px-3.5 py-2 border border-slate-300 text-slate-700 text-xs font-bold rounded-lg hover:border-[#123B5D]"
                        >
                          تفاصيل المنتج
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
                        تنزيل برقم الطلب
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
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <h2 id="unlock-dialog-title" className="text-lg font-extrabold text-[#123B5D] mb-2">
              التحقق من استحقاق الملف الرقمي
            </h2>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              لتحميل <strong>{unlockAsset.title}</strong>، أدخل مرجع الطلب ورقم الهاتف المرتبط به
              (يتطلب أن يكون الدفع مؤكداً من الإدارة).
            </p>

            {unlockError && (
              <p className="text-xs text-[#D21034] bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
                {unlockError}
              </p>
            )}

            <form onSubmit={handlePaidDownload} className="space-y-4">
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
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUnlockAsset(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={downloading}
                  className="px-5 py-2 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] disabled:opacity-60"
                >
                  {downloading ? 'جاري التحقق والتحميل...' : 'تحقق وحمّل الملف'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
