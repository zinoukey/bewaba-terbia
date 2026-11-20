import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { EmptyState } from '../../components/common/StateViews';
import { useCart } from '../../context/CartContext';
import { useCatalog } from '../../context/CatalogContext';
import { calculateTrustedOrderTotals, formatDzd } from '../../lib/pricing';
import { applySeoMetadata } from '../../lib/seo';
import { validateCheckoutInput } from '../../lib/validation';
import { submitOrder } from '../../services/api.service';

export function CheckoutPage() {
  const navigate = useNavigate();
  const { items, clearCart } = useCart();
  const { products, promotions, siteSettings, refreshCatalog } = useCatalog();

  const wilayas = siteSettings.deliveryConfig.wilayas;
  const [customerName, setCustomerName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [wilayaCode, setWilayaCode] = useState('16');
  const [commune, setCommune] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryType, setDeliveryType] = useState<'home' | 'stop_desk'>('home');
  const [customerNotes, setCustomerNotes] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [clientRequestId] = useState(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `req-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );

  useEffect(() => {
    applySeoMetadata({
      title: 'إتمام الطلب — بوابة التربية',
      description: 'أكمل معلومات التوصيل لتأكيد طلبك من بوابة التربية.',
      noIndex: true,
    });
  }, []);

  const selectedWilaya = useMemo(
    () => wilayas.find((w) => w.code === wilayaCode),
    [wilayas, wilayaCode],
  );

  useEffect(() => {
    if (selectedWilaya && selectedWilaya.communes.length > 0) {
      setCommune(selectedWilaya.communes[0]);
    } else {
      setCommune('');
    }
  }, [selectedWilaya]);

  const previewCalc = useMemo(() => {
    if (items.length === 0 || products.length === 0) return null;
    return calculateTrustedOrderTotals({
      requestedItems: items,
      catalogProducts: products,
      activePromotions: promotions,
      deliveryConfig: siteSettings.deliveryConfig,
      wilayaCode,
      deliveryType,
    });
  }, [items, products, promotions, siteSettings.deliveryConfig, wilayaCode, deliveryType]);

  const requiresPhysical = previewCalc?.ok ? previewCalc.data.requiresPhysicalDelivery : true;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    const payload = {
      customerName,
      phoneNumber,
      wilayaCode,
      commune,
      deliveryAddress: requiresPhysical ? deliveryAddress : deliveryAddress || 'تسليم رقمي إلكتروني',
      deliveryType,
      paymentMethod: (requiresPhysical ? 'cash_on_delivery' : 'admin_verified_transfer') as
        | 'cash_on_delivery'
        | 'admin_verified_transfer',
      customerNotes,
      items,
      clientRequestId,
    };

    const validation = validateCheckoutInput(payload);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitOrder(payload);
      clearCart();
      await refreshCatalog();
      navigate(
        `/order-success/${encodeURIComponent(res.orderReference)}?token=${encodeURIComponent(
          res.confirmationToken,
        )}`,
      );
    } catch (err) {
      const typedErr = err as Error & { fieldErrors?: Record<string, string> };
      if (typedErr.fieldErrors) setFieldErrors(typedErr.fieldErrors);
      setSubmitError(typedErr.message || 'حدث خطأ أثناء تأكيد الطلب.');
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10">
        <Breadcrumbs items={[{ label: 'السلة', to: '/cart' }, { label: 'إتمام الطلب' }]} />
        <EmptyState
          title="لا توجد منتجات في سلة التسوق"
          description="أضف كتاباً أو حقيبة رقمية أولاً للمتابعة إلى صفحة إتمام الطلب."
          actionLabel="استعراض الكتب"
          actionTo="/books"
        />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ label: 'السلة', to: '/cart' }, { label: 'إتمام الطلب' }]} />

      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] mb-2">إتمام الطلب</h1>
      <p className="text-sm text-slate-600 mb-8">
        لا يتطلب الطلب إنشاء حساب. تُراجع الأسعار وتكلفة التوصيل آلياً على الخادم عند التأكيد.
      </p>

      {!siteSettings.deliveryConfig.enabled && requiresPhysical && (
        <div className="mb-6 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-4 text-sm">
          {siteSettings.deliveryConfig.temporaryPauseMessage ||
            'خدمة التوصيل الفيزيائي متوقفة مؤقتاً من إعدادات المنصة.'}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
        >
          {submitError && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 text-[#D21034] rounded-lg p-3.5 text-sm font-medium"
            >
              {submitError}
            </div>
          )}

          <div>
            <label htmlFor="checkout-name" className="block text-sm font-bold text-slate-800 mb-1.5">
              الاسم الكامل <span className="text-[#D21034]">*</span>
            </label>
            <input
              id="checkout-name"
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="مثال: أمين بن يوسف"
              className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm"
            />
            {fieldErrors.customerName && (
              <p className="text-xs text-[#D21034] mt-1">{fieldErrors.customerName}</p>
            )}
          </div>

          <div>
            <label htmlFor="checkout-phone" className="block text-sm font-bold text-slate-800 mb-1.5">
              رقم الهاتف الجزائري <span className="text-[#D21034]">*</span>
            </label>
            <input
              id="checkout-phone"
              type="tel"
              dir="ltr"
              required
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="0550123456"
              className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-left tabular-nums"
            />
            {fieldErrors.phoneNumber && (
              <p className="text-xs text-[#D21034] mt-1">{fieldErrors.phoneNumber}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="checkout-wilaya" className="block text-sm font-bold text-slate-800 mb-1.5">
                الولاية <span className="text-[#D21034]">*</span>
              </label>
              <select
                id="checkout-wilaya"
                value={wilayaCode}
                onChange={(e) => setWilayaCode(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm bg-white"
              >
                {wilayas.map((w) => (
                  <option key={w.code} value={w.code}>
                    {w.code} - {w.nameAr} {!w.isAvailable ? '(غير متاح حالياً)' : ''}
                  </option>
                ))}
              </select>
              {fieldErrors.wilayaCode && (
                <p className="text-xs text-[#D21034] mt-1">{fieldErrors.wilayaCode}</p>
              )}
            </div>

            <div>
              <label htmlFor="checkout-commune" className="block text-sm font-bold text-slate-800 mb-1.5">
                البلدية <span className="text-[#D21034]">*</span>
              </label>
              <input
                id="checkout-commune"
                type="text"
                list="commune-suggestions"
                required
                value={commune}
                onChange={(e) => setCommune(e.target.value)}
                placeholder="اختر أو اكتب البلدية"
                className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm"
              />
              <datalist id="commune-suggestions">
                {(selectedWilaya?.communes ?? []).map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              {fieldErrors.commune && (
                <p className="text-xs text-[#D21034] mt-1">{fieldErrors.commune}</p>
              )}
            </div>
          </div>

          {requiresPhysical && (
            <>
              <div>
                <span className="block text-sm font-bold text-slate-800 mb-2">طريقة التوصيل</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label
                    className={`border rounded-lg p-3 cursor-pointer flex items-center justify-between text-sm ${
                      deliveryType === 'home'
                        ? 'border-[#123B5D] bg-slate-50 font-bold'
                        : 'border-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="deliveryType"
                        checked={deliveryType === 'home'}
                        onChange={() => setDeliveryType('home')}
                      />
                      توصيل إلى المنزل
                    </span>
                    <span className="tabular-nums text-xs">
                      {formatDzd(selectedWilaya?.homeDeliveryFee ?? 0)}
                    </span>
                  </label>

                  <label
                    className={`border rounded-lg p-3 cursor-pointer flex items-center justify-between text-sm ${
                      deliveryType === 'stop_desk'
                        ? 'border-[#123B5D] bg-slate-50 font-bold'
                        : 'border-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="deliveryType"
                        checked={deliveryType === 'stop_desk'}
                        onChange={() => setDeliveryType('stop_desk')}
                      />
                      استلام من المكتب
                    </span>
                    <span className="tabular-nums text-xs">
                      {formatDzd(selectedWilaya?.stopDeskFee ?? 0)}
                    </span>
                  </label>
                </div>
                {selectedWilaya?.estimatedDaysText && (
                  <p className="text-xs text-slate-500 mt-1.5">
                    المدة التقديرية: {selectedWilaya.estimatedDaysText}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-address" className="block text-sm font-bold text-slate-800 mb-1.5">
                  عنوان التوصيل التفصيلي <span className="text-[#D21034]">*</span>
                </label>
                <input
                  id="checkout-address"
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="الحي، الشارع، أو نقطة دالة واضحة"
                  className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm"
                />
                {fieldErrors.deliveryAddress && (
                  <p className="text-xs text-[#D21034] mt-1">{fieldErrors.deliveryAddress}</p>
                )}
              </div>
            </>
          )}

          <div>
            <label htmlFor="checkout-notes" className="block text-sm font-bold text-slate-800 mb-1.5">
              ملاحظات إضافية (اختياري)
            </label>
            <textarea
              id="checkout-notes"
              rows={2}
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
              placeholder="ملاحظة حول وقت الاتصال أو استلام الطلب..."
              className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-700 leading-relaxed">
            طريقة الدفع المعتمدة:{' '}
            <strong>
              {requiresPhysical
                ? 'الدفع عند الاستلام (Cash on Delivery)'
                : 'طلب رقمي — يُفعّل التحميل بعد تأكيد الدفع من الإدارة'}
            </strong>
          </div>

          <button
            type="submit"
            disabled={submitting || (previewCalc !== null && !previewCalc.ok)}
            className="w-full px-6 py-3.5 bg-[#123B5D] text-white text-sm font-bold rounded-lg hover:bg-[#0B2740] transition-colors disabled:bg-slate-300"
          >
            {submitting ? 'جاري تسجيل الطلب والتحقق من المخزون...' : 'تأكيد وإرسال الطلب'}
          </button>
        </form>

        {/* Order Summary */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-lg font-extrabold text-[#123B5D] mb-4">ملخص الطلب</h2>

          {previewCalc && !previewCalc.ok ? (
            <p className="text-sm text-[#D21034] font-medium">{previewCalc.error}</p>
          ) : previewCalc && previewCalc.ok ? (
            <>
              <ul className="divide-y divide-slate-100 mb-4">
                {previewCalc.data.items.map((item) => (
                  <li key={item.productId} className="py-3 flex justify-between gap-3 text-sm">
                    <div>
                      <p className="font-semibold text-slate-900">{item.title}</p>
                      <span className="text-xs text-slate-500 tabular-nums">
                        الكمية: {item.quantity} × {formatDzd(item.unitPrice)}
                      </span>
                    </div>
                    <span className="font-bold tabular-nums shrink-0">
                      {formatDzd(item.lineTotal)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="space-y-2.5 pt-3 border-t border-slate-200 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">المجموع الفرعي</span>
                  <span className="font-semibold tabular-nums">
                    {formatDzd(previewCalc.data.subtotal)}
                  </span>
                </div>
                {previewCalc.data.discountAmount > 0 && (
                  <div className="flex justify-between text-[#006233]">
                    <span>الخصم المطبق</span>
                    <span className="font-semibold tabular-nums">
                      -{formatDzd(previewCalc.data.discountAmount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    رسوم التوصيل ({previewCalc.data.wilayaName})
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatDzd(previewCalc.data.deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between pt-3 border-t border-slate-200 text-base font-extrabold text-[#123B5D]">
                  <span>المجموع الإجمالي</span>
                  <span className="tabular-nums">{formatDzd(previewCalc.data.totalAmount)}</span>
                </div>
              </div>
            </>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
