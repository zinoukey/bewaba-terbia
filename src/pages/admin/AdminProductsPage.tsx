import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { SafeImage } from '../../components/common/SafeImage';
import { useCatalog } from '../../context/CatalogContext';
import { formatDzd } from '../../lib/pricing';
import {
  adminDeleteDoc,
  adminFetchCollection,
  adminSyncSeedBooksToFirestore,
} from '../../services/firestore-admin.service';
import { FORMAT_LABELS, type Product } from '../../types/domain';

export function AdminProductsPage() {
  const { refreshCatalog } = useCatalog();
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [syncingBooks, setSyncingBooks] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const list = await adminFetchCollection<Product>('products');
      setProducts(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر جلب المنتجات.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const handleSyncApprovedBooks = async () => {
    setError(null);
    setNotice(null);
    setSyncingBooks(true);
    try {
      const count = await adminSyncSeedBooksToFirestore();
      await loadProducts();
      await refreshCatalog();
      setNotice(`تمت مزامنة ${count} كتاباً مع الأغلفة المعتمدة في Firestore بنجاح.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر مزامنة الكتب والأغلفة.');
    } finally {
      setSyncingBooks(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminDeleteDoc('products', deleteTarget.id);
      setDeleteTarget(null);
      await loadProducts();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف المنتج.');
    }
  };

  const filtered = products.filter((p) =>
    `${p.title} ${p.slug} ${p.targetRole}`.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-extrabold text-[#123B5D]">إدارة الكتب والمنتجات</h1>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={syncingBooks}
            onClick={() => void handleSyncApprovedBooks()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white border border-slate-300 text-[#123B5D] text-xs font-bold rounded-lg hover:border-[#123B5D] disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingBooks ? 'animate-spin' : ''}`} aria-hidden="true" />
            {syncingBooks ? 'جاري المزامنة...' : 'تحديث الكتب والأغلفة المعتمدة'}
          </button>
          <Link
            to="/admin/products/new"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            إضافة منتج جديد
          </Link>
        </div>
      </div>

      {notice && (
        <div className="bg-emerald-50 border border-emerald-200 text-[#006233] rounded-lg p-3 text-sm font-medium">
          {notice}
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-[#D21034] rounded-lg p-3 text-sm">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <label htmlFor="admin-prod-search" className="sr-only">
          بحث عن منتج
        </label>
        <input
          id="admin-prod-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث بالعنوان أو الرتبة..."
          className="w-full max-w-md border border-slate-300 rounded-lg px-3.5 py-2 text-sm"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">جاري التحميل...</p>
        ) : filtered.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            لا توجد منتجات مسجلة في Firestore. استخدم زر تحديث الكتب المعتمدة أعلاه أو أضف
            منتجاً جديداً.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-bold">الغلاف والعنوان</th>
                  <th className="py-3 px-4 font-bold">الصيغة</th>
                  <th className="py-3 px-4 font-bold">السعر</th>
                  <th className="py-3 px-4 font-bold">المخزون</th>
                  <th className="py-3 px-4 font-bold">الحالة</th>
                  <th className="py-3 px-4 font-bold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-bold text-[#123B5D]">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-14 rounded border border-slate-200 bg-white overflow-hidden shrink-0">
                          <SafeImage
                            src={p.coverImage}
                            alt={p.title}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <span>{p.title}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{FORMAT_LABELS[p.format]}</td>
                    <td className="py-3 px-4 tabular-nums font-semibold">{formatDzd(p.price)}</td>
                    <td className="py-3 px-4 tabular-nums">
                      {p.format === 'digital' ? (
                        <span className="text-[#123B5D] text-xs font-medium">رقمي</span>
                      ) : (
                        <span
                          className={`font-semibold ${
                            p.stockQuantity <= 0
                              ? 'text-[#D21034]'
                              : p.stockQuantity <= 5
                              ? 'text-amber-700'
                              : 'text-slate-800'
                          }`}
                        >
                          {p.stockQuantity}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className={p.isPublished ? 'text-[#006233] font-bold' : 'text-slate-500'}>
                        {p.isPublished ? 'منشور' : 'مسودة'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/admin/products/edit/${p.id}`}
                          aria-label={`تعديل ${p.title}`}
                          className="p-1.5 text-[#123B5D] hover:bg-slate-100 rounded"
                        >
                          <Pencil className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          aria-label={`حذف ${p.title}`}
                          className="p-1.5 text-[#D21034] hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6">
            <h2 className="text-base font-extrabold text-[#123B5D] mb-2">تأكيد الحذف</h2>
            <p className="text-xs text-slate-600 mb-5">
              هل أنت متأكد من حذف المنتج <strong>{deleteTarget.title}</strong>؟
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 bg-[#D21034] text-white text-xs font-bold rounded-lg"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
