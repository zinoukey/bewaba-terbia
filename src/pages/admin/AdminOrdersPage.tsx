import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download, Printer } from 'lucide-react';
import { ShippingSlipModal } from '../../components/admin/ShippingSlipModal';
import { useAuth } from '../../context/AuthContext';
import { useCatalog } from '../../context/CatalogContext';
import { buildOrdersCsv } from '../../lib/admin-tools';
import { formatDzd } from '../../lib/pricing';
import { fetchAdminOrders, updateAdminOrderStatus } from '../../services/api.service';
import {
  adminFetchCollection,
  adminSyncOrderToFirestore,
  adminUpdateProductStock,
} from '../../services/firestore-admin.service';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type Order,
  type OrderStatus,
  type PaymentStatus,
  type Product,
} from '../../types/domain';

export function AdminOrdersPage() {
  const { getIdToken } = useAuth();
  const { siteSettings } = useCatalog();
  const [orders, setOrders] = useState<Array<Order & { syncedToFirestore?: boolean }>>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [slipOrder, setSlipOrder] = useState<Order | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const data = await fetchAdminOrders(token);
      setOrders(data.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل الطلبات.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter && o.orderStatus !== statusFilter) return false;
      if (q) {
        const hay = `${o.orderReference} ${o.customerName} ${o.phoneNumber} ${o.wilaya}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, search, statusFilter]);

  const handleExportCsv = () => {
    if (filtered.length === 0) return;
    const csv = buildOrdersCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bewaba-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-[#123B5D]">إدارة الطلبات</h1>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#006233] text-white text-xs font-bold rounded-lg hover:bg-[#004d28] disabled:opacity-50"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          تصدير CSV ({filtered.length})
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-[#D21034] rounded-lg p-3 text-sm">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3">
        <input
          type="search"
          aria-label="بحث في الطلبات"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث بالمرجع، الاسم، الهاتف، أو الولاية..."
          className="flex-1 min-w-[220px] border border-slate-300 rounded-lg px-3.5 py-2 text-sm"
        />
        <select
          aria-label="تصفية حسب حالة الطلب"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-slate-300 rounded-lg px-3.5 py-2 text-sm bg-white"
        >
          <option value="">كل الحالات</option>
          {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
            <option key={st} value={st}>
              {ORDER_STATUS_LABELS[st]}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">جاري تحميل الطلبات...</p>
        ) : filtered.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">لا توجد طلبات مطابقة.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-bold">المرجع</th>
                  <th className="py-3 px-4 font-bold">العميل</th>
                  <th className="py-3 px-4 font-bold">الهاتف</th>
                  <th className="py-3 px-4 font-bold">الولاية</th>
                  <th className="py-3 px-4 font-bold">حالة الطلب</th>
                  <th className="py-3 px-4 font-bold">الدفع</th>
                  <th className="py-3 px-4 font-bold">الإجمالي</th>
                  <th className="py-3 px-4 font-bold">التخزين</th>
                  <th className="py-3 px-4 font-bold">بوليصة الشحن</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((o) => (
                  <tr key={o.orderReference} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-bold">
                      <Link
                        to={`/admin/orders/${o.orderReference}`}
                        className="text-[#123B5D] hover:underline"
                      >
                        {o.orderReference}
                      </Link>
                    </td>
                    <td className="py-3 px-4 font-medium">{o.customerName}</td>
                    <td className="py-3 px-4 tabular-nums font-mono text-xs" dir="ltr">
                      {o.phoneNumber}
                    </td>
                    <td className="py-3 px-4 text-xs">{o.wilaya}</td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      {ORDER_STATUS_LABELS[o.orderStatus]}
                    </td>
                    <td className="py-3 px-4 text-xs">{PAYMENT_STATUS_LABELS[o.paymentStatus]}</td>
                    <td className="py-3 px-4 tabular-nums font-bold">{formatDzd(o.totalAmount)}</td>
                    <td className="py-3 px-4 text-xs">
                      <span
                        className={
                          o.syncedToFirestore
                            ? 'text-[#006233] font-semibold'
                            : 'text-amber-700 font-medium'
                        }
                      >
                        {o.syncedToFirestore ? 'Firestore' : 'سجل الخادم'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <button
                        type="button"
                        onClick={() => setSlipOrder(o)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 text-[#123B5D] font-bold rounded-lg hover:bg-slate-200 whitespace-nowrap"
                      >
                        <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                        البوليصة
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {slipOrder && (
        <ShippingSlipModal
          order={slipOrder}
          siteSettings={siteSettings}
          onClose={() => setSlipOrder(null)}
        />
      )}
    </div>
  );
}

export function AdminOrderDetailPage() {
  const { id = '' } = useParams();
  const { getIdToken } = useAuth();
  const { isFirestoreSeeded, refreshCatalog, siteSettings } = useCatalog();
  const [order, setOrder] = useState<Order | null>(null);
  const [orderStatus, setOrderStatus] = useState<OrderStatus>('new');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('pending');
  const [internalNotes, setInternalNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [showSlip, setShowSlip] = useState(false);

  useEffect(() => {
    getIdToken().then(async (token) => {
      if (!token) return;
      try {
        const data = await fetchAdminOrders(token);
        const found = data.orders.find((o) => o.orderReference === id || o.id === id);
        if (found) {
          setOrder(found);
          setOrderStatus(found.orderStatus);
          setPaymentStatus(found.paymentStatus);
          setInternalNotes(found.internalNotes ?? '');
        }
      } finally {
        setLoading(false);
      }
    });
  }, [id, getIdToken]);

  const applyStatusUpdate = async (
    nextOrderStatus: OrderStatus,
    nextPaymentStatus: PaymentStatus,
    notes: string,
  ) => {
    if (!order) return;
    setSaving(true);
    setMessage(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const {
        order: updated,
        syncedToFirestore: wasAlreadySynced,
        previousOrderStatus,
      } = await updateAdminOrderStatus(token, order.orderReference, {
        orderStatus: nextOrderStatus,
        paymentStatus: nextPaymentStatus,
        internalNotes: notes,
      });

      await adminSyncOrderToFirestore(updated);

      if (isFirestoreSeeded) {
        const fsProducts = await adminFetchCollection<Product>('products').catch(() => []);
        const deductMap: Record<string, number> = {};

        if (!wasAlreadySynced) {
          if (updated.orderStatus !== 'cancelled') {
            for (const item of updated.items) {
              if (item.format === 'physical' || item.format === 'bundle') {
                const prod = fsProducts.find((p) => p.id === item.productId);
                if (prod) {
                  await adminUpdateProductStock(
                    item.productId,
                    Math.max(0, prod.stockQuantity - item.quantity),
                    prod.format,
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
              orderReference: updated.orderReference,
              deductReservedForProductIds: deductMap,
            }),
          });
        } else if (previousOrderStatus !== 'cancelled' && updated.orderStatus === 'cancelled') {
          for (const item of updated.items) {
            if (item.format === 'physical' || item.format === 'bundle') {
              const prod = fsProducts.find((p) => p.id === item.productId);
              if (prod) {
                await adminUpdateProductStock(
                  item.productId,
                  prod.stockQuantity + item.quantity,
                  prod.format,
                );
              }
            }
          }
        } else if (previousOrderStatus === 'cancelled' && updated.orderStatus !== 'cancelled') {
          for (const item of updated.items) {
            if (item.format === 'physical' || item.format === 'bundle') {
              const prod = fsProducts.find((p) => p.id === item.productId);
              if (prod) {
                await adminUpdateProductStock(
                  item.productId,
                  Math.max(0, prod.stockQuantity - item.quantity),
                  prod.format,
                );
              }
            }
          }
        }
      }

      setOrder(updated);
      setOrderStatus(updated.orderStatus);
      setPaymentStatus(updated.paymentStatus);
      await refreshCatalog();
      setMessage('تم تحديث حالة الطلب والمخزون والمزامنة مع Firestore بنجاح.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'تعذر التحديث.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await applyStatusUpdate(orderStatus, paymentStatus, internalNotes);
  };

  const hasDigitalItems = Boolean(order?.items.some((it) => it.format === 'digital' || it.format === 'bundle'));
  const isPaymentConfirmed = order?.paymentStatus === 'verified' || order?.paymentStatus === 'paid';
  const showQuickConfirmDigital =
    Boolean(order) && hasDigitalItems && order?.orderStatus !== 'cancelled' && !isPaymentConfirmed;

  if (loading) return <p className="p-8 text-sm text-slate-500">جاري تحميل تفاصيل الطلب...</p>;
  if (!order) return <p className="p-8 text-sm text-[#D21034]">الطلب غير موجود.</p>;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-[#123B5D]">
          تفاصيل الطلب <span className="font-mono">{order.orderReference}</span>
        </h1>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowSlip(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740]"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            طباعة بوليصة الشحن
          </button>
          <Link to="/admin/orders" className="text-xs font-bold text-[#2D8FCB]">
            العودة للطلبات
          </Link>
        </div>
      </div>

      {message && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-sm font-medium text-[#123B5D]">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 text-sm">
          <h2 className="text-base font-extrabold text-[#123B5D] mb-2">معلومات العميل والتوصيل</h2>
          <p>
            <span className="text-slate-500">الاسم:</span> <strong>{order.customerName}</strong>
          </p>
          <p>
            <span className="text-slate-500">الهاتف:</span>{' '}
            <strong dir="ltr" className="font-mono">
              {order.phoneNumber}
            </strong>
          </p>
          <p>
            <span className="text-slate-500">الولاية / البلدية:</span> {order.wilaya} —{' '}
            {order.commune}
          </p>
          <p>
            <span className="text-slate-500">العنوان:</span> {order.deliveryAddress}
          </p>
          {order.customerNotes && (
            <p>
              <span className="text-slate-500">ملاحظة العميل:</span> {order.customerNotes}
            </p>
          )}
        </section>

        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-extrabold text-[#123B5D]">تحديث الحالة والدفع</h2>

          <div>
            <label htmlFor="ord-status" className="block text-xs font-bold text-slate-700 mb-1">
              حالة الطلب
            </label>
            <select
              id="ord-status"
              value={orderStatus}
              onChange={(e) => setOrderStatus(e.target.value as OrderStatus)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                <option key={st} value={st}>
                  {ORDER_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pay-status" className="block text-xs font-bold text-slate-700 mb-1">
              حالة الدفع (تفتح التحميل الرقمي عند التأكيد)
            </label>
            <select
              id="pay-status"
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              {(Object.keys(PAYMENT_STATUS_LABELS) as PaymentStatus[]).map((ps) => (
                <option key={ps} value={ps}>
                  {PAYMENT_STATUS_LABELS[ps]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ord-notes" className="block text-xs font-bold text-slate-700 mb-1">
              ملاحظات داخلية للإدارة
            </label>
            <textarea
              id="ord-notes"
              rows={2}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          {showQuickConfirmDigital && order && (
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                const nextStatus =
                  order.orderStatus === 'new' || order.orderStatus === 'pending_confirmation'
                    ? 'confirmed'
                    : order.orderStatus;
                void applyStatusUpdate(nextStatus, 'verified', internalNotes);
              }}
              className="w-full py-2.5 bg-[#006233] text-white text-xs font-bold rounded-lg hover:bg-[#004d28] disabled:opacity-60"
            >
              تأكيد الدفع وتفعيل التحميل الرقمي فوراً
            </button>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740]"
          >
            {saving ? 'جاري الحفظ...' : 'حفظ التحديثات'}
          </button>
        </form>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-extrabold text-[#123B5D] mb-4">تفاصيل المنتجات والمبالغ</h2>
        <ul className="divide-y divide-slate-100 text-sm mb-4">
          {order.items.map((it) => {
            const isDig = it.format === 'digital' || it.format === 'bundle';
            const unlocked =
              order.orderStatus !== 'cancelled' &&
              (order.paymentStatus === 'verified' || order.paymentStatus === 'paid');
            return (
              <li key={it.productId} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span>
                    {it.title} × {it.quantity}
                  </span>
                  {isDig && (
                    <span
                      className={`mr-2 inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                        unlocked
                          ? 'bg-emerald-50 text-[#006233]'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {order.orderStatus === 'cancelled'
                        ? 'التحميل الرقمي معطل (طلب ملغى)'
                        : unlocked
                          ? 'التحميل الرقمي مفعل'
                          : 'بانتظار تأكيد الدفع للتحميل'}
                    </span>
                  )}
                </div>
                <span className="font-bold tabular-nums">{formatDzd(it.lineTotal)}</span>
              </li>
            );
          })}
        </ul>
        <div className="border-t border-slate-200 pt-3 text-sm space-y-1">
          <div className="flex justify-between">
            <span>المجموع الفرعي</span>
            <span className="tabular-nums">{formatDzd(order.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>التوصيل</span>
            <span className="tabular-nums">{formatDzd(order.deliveryFee)}</span>
          </div>
          <div className="flex justify-between font-extrabold text-[#123B5D] pt-1">
            <span>الإجمالي</span>
            <span className="tabular-nums">{formatDzd(order.totalAmount)}</span>
          </div>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-extrabold text-[#123B5D] mb-3">سجل تغييرات الحالة</h2>
        <ul className="space-y-2 text-xs text-slate-600">
          {order.statusHistory.map((h, i) => (
            <li key={i} className="flex justify-between border-b border-slate-100 pb-2">
              <span>
                <strong>{ORDER_STATUS_LABELS[h.status]}</strong> — بواسطة: {h.changedBy}
              </span>
              <span className="font-mono tabular-nums">{h.changedAt.slice(0, 19)}</span>
            </li>
          ))}
        </ul>
      </section>

      {showSlip && (
        <ShippingSlipModal
          order={order}
          siteSettings={siteSettings}
          onClose={() => setShowSlip(false)}
        />
      )}
    </div>
  );
}
