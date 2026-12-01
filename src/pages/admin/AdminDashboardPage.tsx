import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Database, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCatalog } from '../../context/CatalogContext';
import { formatDzd } from '../../lib/pricing';
import { fetchAdminOrders } from '../../services/api.service';
import {
  adminFetchCollection,
  adminSyncOrderToFirestore,
  adminUpdateProductStock,
  initializeSeedCatalogInFirestore,
} from '../../services/firestore-admin.service';
import { ORDER_STATUS_LABELS, type Order, type Product } from '../../types/domain';

export function AdminDashboardPage() {
  const { getIdToken } = useAuth();
  const { isFirestoreSeeded, refreshCatalog } = useCatalog();
  const [orders, setOrders] = useState<Array<Order & { syncedToFirestore?: boolean }>>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const [orderData, fsProducts] = await Promise.all([
        fetchAdminOrders(token),
        adminFetchCollection<Product>('products').catch(() => []),
      ]);
      setOrders(orderData.orders);
      setProducts(fsProducts);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'تعذر تحميل بيانات لوحة التحكم.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSeedFirestore = async () => {
    setActionBusy(true);
    setFeedback(null);
    try {
      await initializeSeedCatalogInFirestore();
      await refreshCatalog();
      await loadData();
      setFeedback('تمت تهيئة الجداول الأساسية (الكتب، التصنيفات، الولايات الـ 58، بنك الاختبارات PDF، والمقالات) في Firestore بنجاح.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'تعذر تهيئة البيانات في Firestore.');
    } finally {
      setActionBusy(false);
    }
  };

  const unsyncedOrders = orders.filter((o) => !o.syncedToFirestore);

  const handleSyncOrders = async () => {
    setActionBusy(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      for (const order of unsyncedOrders) {
        await adminSyncOrderToFirestore(order);
        const deductMap: Record<string, number> = {};
        if (order.orderStatus !== 'cancelled') {
          for (const item of order.items) {
            if (item.format === 'physical' || item.format === 'bundle') {
              const currentProd = products.find((p) => p.id === item.productId);
              if (currentProd) {
                await adminUpdateProductStock(
                  item.productId,
                  Math.max(0, currentProd.stockQuantity - item.quantity),
                  currentProd.format,
                );
                deductMap[item.productId] = item.quantity;
              }
            }
          }
        }
        await fetch('/api/admin/sync-ledger', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            orderReference: order.orderReference,
            deductReservedForProductIds: deductMap,
          }),
        });
      }
      await refreshCatalog();
      await loadData();
      setFeedback(`تمت مزامنة ${unsyncedOrders.length} طلب مع Firestore وتحديث المخزون بنجاح.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'تعذر مزامنة الطلبات.');
    } finally {
      setActionBusy(false);
    }
  };

  // Real metrics strictly computed from recorded orders & Firestore products
  const totalOrders = orders.length;
  const newOrders = orders.filter((o) => o.orderStatus === 'new').length;
  const confirmedOrders = orders.filter((o) => o.orderStatus === 'confirmed').length;
  const deliveredOrders = orders.filter((o) => o.orderStatus === 'delivered').length;
  const actualRevenue = orders
    .filter((o) => o.orderStatus === 'delivered' || o.paymentStatus === 'paid' || o.paymentStatus === 'verified')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const lowStockProducts = products.filter(
    (p) => p.format !== 'digital' && p.stockQuantity <= 5,
  );

  const salesByProduct = new Map<string, { title: string; qty: number; revenue: number }>();
  for (const o of orders) {
    if (o.orderStatus === 'cancelled') continue;
    for (const item of o.items) {
      const prev = salesByProduct.get(item.productId) ?? {
        title: item.title,
        qty: 0,
        revenue: 0,
      };
      prev.qty += item.quantity;
      prev.revenue += item.lineTotal;
      salesByProduct.set(item.productId, prev);
    }
  }
  const bestSellers = Array.from(salesByProduct.values())
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#123B5D]">لوحة القيادة</h1>
          <p className="text-xs text-slate-500 mt-1">
            جميع الإحصائيات مستخلصة حصرياً من السجلات الفعلية المسجلة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/admin/products/new"
            className="px-3.5 py-2 bg-[#123B5D] text-white rounded-lg text-xs font-bold hover:bg-[#0B2740]"
          >
            + إضافة منتج
          </Link>
          <Link
            to="/admin/articles"
            className="px-3.5 py-2 bg-[#006233] text-white rounded-lg text-xs font-bold hover:bg-[#004d28]"
          >
            + إضافة موضوع
          </Link>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-700 hover:border-[#123B5D]"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            تحديث البيانات
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-[#123B5D] font-medium">
          {feedback}
        </div>
      )}

      {!isFirestoreSeeded && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-extrabold text-amber-950">
              قاعدة بيانات Firestore لم تُهيّأ بعد
            </h2>
            <p className="text-xs text-amber-900 mt-1">
              اضغط لكتابة الكتالوج الأولي وإعدادات الولايات الـ 58 وبنك الاختبارات PDF مباشرة في Firestore.
            </p>
          </div>
          <button
            type="button"
            disabled={actionBusy}
            onClick={() => void handleSeedFirestore()}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] disabled:opacity-50"
          >
            <Database className="w-4 h-4" aria-hidden="true" />
            {actionBusy ? 'جاري التهيئة...' : 'تهيئة البيانات الأساسية في Firestore'}
          </button>
        </div>
      )}

      {unsyncedOrders.length > 0 && isFirestoreSeeded && (
        <div className="bg-sky-50 border border-sky-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-extrabold text-[#123B5D]">
              يوجد {unsyncedOrders.length} طلبات جديدة في سجل الخادم بانتظار الحفظ في Firestore
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              لأن المشروع يعمل بصلاحيات قواعد الأمان دون مفتاح خدمة Admin IAM، اضغط لمزامنة الطلبات
              المؤقتة إلى Firestore وخصم المخزون الفعلي.
            </p>
          </div>
          <button
            type="button"
            disabled={actionBusy}
            onClick={() => void handleSyncOrders()}
            className="px-4 py-2.5 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740]"
          >
            مزامنة الطلبات الآن
          </button>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">إجمالي الطلبات</p>
          <p className="text-2xl font-extrabold text-[#123B5D] mt-2 tabular-nums">{totalOrders}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">طلبات جديدة</p>
          <p className="text-2xl font-extrabold text-[#2D8FCB] mt-2 tabular-nums">{newOrders}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">طلبات مؤكدة</p>
          <p className="text-2xl font-extrabold text-[#123B5D] mt-2 tabular-nums">
            {confirmedOrders}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">طلبات مسلمة</p>
          <p className="text-2xl font-extrabold text-[#006233] mt-2 tabular-nums">
            {deliveredOrders}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 col-span-2 lg:col-span-1">
          <p className="text-xs text-slate-500">الإيرادات الفعلية المحققة</p>
          <p className="text-xl font-extrabold text-[#0F172A] mt-2 tabular-nums">
            {formatDzd(actualRevenue)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Orders */}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-extrabold text-[#123B5D]">أحدث الطلبات</h2>
            <Link to="/admin/orders" className="text-xs font-bold text-[#2D8FCB]">
              إدارة الطلبات
            </Link>
          </div>
          {orders.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">لم تُسجَّل طلبات بعد.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 font-semibold">المرجع</th>
                    <th className="py-2 font-semibold">العميل</th>
                    <th className="py-2 font-semibold">الحالة</th>
                    <th className="py-2 font-semibold text-left">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.slice(0, 6).map((o) => (
                    <tr key={o.orderReference} className="hover:bg-slate-50">
                      <td className="py-2.5 font-mono font-bold">
                        <Link
                          to={`/admin/orders/${o.orderReference}`}
                          className="text-[#123B5D] hover:underline"
                        >
                          {o.orderReference}
                        </Link>
                      </td>
                      <td className="py-2.5">{o.customerName}</td>
                      <td className="py-2.5">{ORDER_STATUS_LABELS[o.orderStatus]}</td>
                      <td className="py-2.5 text-left tabular-nums font-bold">
                        {formatDzd(o.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Low Stock & Best Sellers */}
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-extrabold text-[#123B5D]">تنبيهات انخفاض المخزون</h2>
              <Link to="/admin/products" className="text-xs font-bold text-[#2D8FCB]">
                إدارة المنتجات
              </Link>
            </div>
            {lowStockProducts.length === 0 ? (
              <p className="text-xs text-slate-500">
                لا توجد منتجات منخفضة المخزون حالياً في Firestore.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 text-xs">
                {lowStockProducts.map((p) => (
                  <li key={p.id} className="py-2.5 flex justify-between items-center">
                    <Link to={`/admin/products/edit/${p.id}`} className="font-bold text-[#123B5D]">
                      {p.title}
                    </Link>
                    <span className="tabular-nums font-bold text-[#D21034]">
                      المتبقي: {p.stockQuantity}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-extrabold text-[#123B5D] mb-4">
              الأكثر مبيعاً (من الطلبات الفعلية)
            </h2>
            {bestSellers.length === 0 ? (
              <p className="text-xs text-slate-500">لا توجد بيانات مبيعات مسجلة بعد.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-xs">
                {bestSellers.map((bs, idx) => (
                  <li key={idx} className="py-2.5 flex justify-between items-center gap-3">
                    <span className="font-semibold text-slate-800 truncate">{bs.title}</span>
                    <span className="tabular-nums text-slate-600 shrink-0">
                      {bs.qty} نسخة · {formatDzd(bs.revenue)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
