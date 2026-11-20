import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Download, Lock } from 'lucide-react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { LoadingState } from '../../components/common/StateViews';
import { formatDzd } from '../../lib/pricing';
import { applySeoMetadata } from '../../lib/seo';
import { downloadDigitalAssetBlob, lookupOrderReceipt } from '../../services/api.service';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type Order,
} from '../../types/domain';

export function OrderSuccessPage() {
  const { reference = '' } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const [order, setOrder] = useState<Order | null>(null);
  const [refInput, setRefInput] = useState(reference);
  const [phoneInput, setPhoneInput] = useState('');
  const [loading, setLoading] = useState(Boolean(reference && token));
  const [error, setError] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    setRefInput(reference);
  }, [reference]);

  useEffect(() => {
    applySeoMetadata({
      title: reference ? `متابعة الطلب ${reference} — بوابة التربية` : 'تتبع الطلب — بوابة التربية',
      description: 'متابعة حالة الطلب وعرض تفاصيل الوصل في بوابة التربية.',
      noIndex: true,
    });
  }, [reference]);

  useEffect(() => {
    if (!reference || !token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    lookupOrderReceipt({ reference, token })
      .then((data) => {
        setOrder(data);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'تعذر جلب تفاصيل الطلب.'))
      .finally(() => setLoading(false));
  }, [reference, token]);

  const handlePhoneVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanRef = (refInput || reference).trim().toUpperCase();
    if (!cleanRef) {
      setError('يرجى إدخال رقم مرجع الطلب.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await lookupOrderReceipt({ reference: cleanRef, phone: phoneInput });
      setOrder(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'رقم الهاتف أو المرجع غير مطابق.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <LoadingState message="جاري استرجاع تفاصيل الطلب..." />;
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <Breadcrumbs items={[{ label: 'متابعة الطلب' }]} />

      {!order ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <h1 className="text-xl font-extrabold text-[#123B5D] mb-2">
            {reference ? `الاطلاع على وصل الطلب (${reference})` : 'تتبع حالة طلبك'}
          </h1>
          <p className="text-sm text-slate-600 mb-5">
            لحماية خصوصية بياناتك، يرجى إدخال رقم مرجع الطلب ورقم الهاتف المستعمل عند إرسال الطلب لعرض تفاصيله.
          </p>
          {error && (
            <p className="text-sm text-[#D21034] bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
              {error}
            </p>
          )}
          <form onSubmit={handlePhoneVerify} className="space-y-3 sm:space-y-0 sm:flex sm:gap-3">
            {!reference && (
              <div className="sm:w-52">
                <label htmlFor="verify-order-ref" className="sr-only">
                  رقم مرجع الطلب
                </label>
                <input
                  id="verify-order-ref"
                  type="text"
                  dir="ltr"
                  required
                  value={refInput}
                  onChange={(e) => setRefInput(e.target.value)}
                  placeholder="BT-2026-XXXXXX"
                  className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-left font-mono uppercase"
                />
              </div>
            )}
            <label htmlFor="verify-order-phone" className="sr-only">
              رقم الهاتف
            </label>
            <input
              id="verify-order-phone"
              type="tel"
              dir="ltr"
              required
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="0550123456"
              className="w-full sm:flex-1 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-left tabular-nums"
            />
            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-2.5 bg-[#123B5D] text-white text-sm font-bold rounded-lg hover:bg-[#0B2740] whitespace-nowrap"
            >
              عرض تفاصيل الطلب
            </button>
          </form>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex items-start gap-3 pb-6 mb-6 border-b border-slate-100">
            <CheckCircle2 className="w-7 h-7 text-[#006233] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h1 className="text-2xl font-extrabold text-[#123B5D]">تم استلام طلبك بنجاح</h1>
              <p className="text-sm text-slate-600 mt-1">
                رقم المرجع:{' '}
                <strong className="font-mono text-[#0F172A]" dir="ltr">
                  {order.orderReference}
                </strong>
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pb-6 mb-6 border-b border-slate-100">
            <div>
              <dt className="text-xs text-slate-500">العميل</dt>
              <dd className="font-bold text-slate-900 mt-0.5">{order.customerName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">رقم الهاتف</dt>
              <dd className="font-bold text-slate-900 mt-0.5 tabular-nums" dir="ltr">
                {order.phoneNumber}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">الولاية والبلدية</dt>
              <dd className="font-bold text-slate-900 mt-0.5">
                {order.wilaya} — {order.commune}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">حالة الطلب / الدفع</dt>
              <dd className="font-bold text-[#123B5D] mt-0.5">
                {ORDER_STATUS_LABELS[order.orderStatus]} ·{' '}
                {PAYMENT_STATUS_LABELS[order.paymentStatus]}
              </dd>
            </div>
          </dl>

          <h2 className="text-base font-bold text-[#123B5D] mb-3">المنتجات المطلوبة</h2>
          {downloadError && (
            <p className="text-xs text-[#D21034] bg-red-50 border border-red-200 rounded-lg p-3 mb-3">
              {downloadError}
            </p>
          )}
          <ul className="divide-y divide-slate-100 mb-6">
            {order.items.map((item) => {
              const paymentOk =
                order.orderStatus !== 'cancelled' &&
                (order.paymentStatus === 'verified' || order.paymentStatus === 'paid');
              const dlQuery = token
                ? `token=${encodeURIComponent(token)}`
                : `phone=${encodeURIComponent(order.phoneNumber)}`;
              return (
                <li key={item.productId} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{item.title}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      الكمية: {item.quantity} × {formatDzd(item.unitPrice)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {item.digitalAssetId &&
                      (paymentOk ? (
                        <button
                          type="button"
                          onClick={async () => {
                            setDownloadError(null);
                            try {
                              await downloadDigitalAssetBlob(
                                `/api/digital-assets/${encodeURIComponent(
                                  item.digitalAssetId!,
                                )}/download?orderRef=${encodeURIComponent(order.orderReference)}&${dlQuery}`,
                                { fallbackFileName: `${item.digitalAssetId}.txt` },
                              );
                            } catch (err) {
                              setDownloadError(
                                err instanceof Error ? err.message : 'تعذر تحميل الملف الرقمي.',
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#006233] text-white text-xs font-bold rounded-lg hover:bg-[#004d28]"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          تحميل الملف الرقمي
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-amber-800">
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          {order.orderStatus === 'cancelled'
                            ? 'تم إلغاء الطلب — التحميل معطل'
                            : 'بانتظار تأكيد الدفع للتحميل'}
                        </span>
                      ))}
                    <span className="font-bold tabular-nums">{formatDzd(item.lineTotal)}</span>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2 text-sm mb-6">
            <div className="flex justify-between">
              <span className="text-slate-600">المجموع الفرعي</span>
              <span className="tabular-nums font-medium">{formatDzd(order.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">رسوم التوصيل</span>
              <span className="tabular-nums font-medium">{formatDzd(order.deliveryFee)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200 font-extrabold text-[#123B5D]">
              <span>الإجمالي</span>
              <span className="tabular-nums">{formatDzd(order.totalAmount)}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/books"
              className="px-5 py-2.5 bg-[#123B5D] text-white text-sm font-bold rounded-lg hover:bg-[#0B2740]"
            >
              تصفح المزيد من الكتب
            </Link>
            <Link
              to="/"
              className="px-5 py-2.5 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:border-[#123B5D]"
            >
              العودة إلى الرئيسية
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
