import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { SafeImage } from '../../components/common/SafeImage';
import { EmptyState } from '../../components/common/StateViews';
import { useCart } from '../../context/CartContext';
import { useCatalog } from '../../context/CatalogContext';
import { formatDzd, getDiscountedUnitPrice } from '../../lib/pricing';
import { applySeoMetadata } from '../../lib/seo';
import { FORMAT_LABELS } from '../../types/domain';

export function CartPage() {
  const { items, updateQuantity, removeItem, clearCart } = useCart();
  const { products, promotions } = useCatalog();

  useEffect(() => {
    applySeoMetadata({
      title: 'سلة التسوق — بوابة التربية',
      description: 'مراجعة الكتب والمراجع المختارة قبل إتمام الطلب.',
      noIndex: true,
    });
  }, []);

  const enrichedItems = items
    .map((ci) => {
      const product = products.find((p) => p.id === ci.productId);
      if (!product) return null;
      const { finalPrice } = getDiscountedUnitPrice(product, promotions);
      return {
        ...ci,
        product,
        unitPrice: finalPrice,
        lineTotal: finalPrice * ci.quantity,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const subtotal = enrichedItems.reduce((sum, x) => sum + x.lineTotal, 0);
  const hasStockConflict = enrichedItems.some(
    (x) => x.product.format !== 'digital' && (x.product.stockQuantity <= 0 || x.quantity > x.product.stockQuantity),
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ label: 'سلة التسوق' }]} />

      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D]">سلة التسوق</h1>
        {enrichedItems.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="text-xs font-medium text-[#D21034] hover:underline"
          >
            إفراغ السلة
          </button>
        )}
      </div>

      {enrichedItems.length === 0 ? (
        <EmptyState
          title="سلة التسوق فارغة حالياً"
          description="تصفح كتالوج الكتب والأدلة التربوية لإضافة المراجع التي تحتاجها."
          actionLabel="اكتشف الكتب"
          actionTo="/books"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {enrichedItems.map(({ product, quantity, unitPrice, lineTotal }) => {
              const maxQty = product.format === 'digital' ? 50 : Math.max(0, product.stockQuantity);
              const exceedsStock = product.format !== 'digital' && quantity > product.stockQuantity;
              return (
                <div key={product.id} className="p-4 sm:p-5 flex gap-4 items-center">
                  <Link
                    to={`/books/${product.slug}`}
                    className="w-16 h-20 rounded-lg overflow-hidden bg-slate-100 shrink-0 border border-slate-200"
                  >
                    <SafeImage
                      src={product.coverImage}
                      alt={product.title}
                      className="w-full h-full object-cover"
                    />
                  </Link>

                  <div className="flex-1 min-w-0">
                    <Link
                      to={`/books/${product.slug}`}
                      className="text-sm font-bold text-[#123B5D] hover:text-[#2D8FCB] block truncate"
                    >
                      {product.title}
                    </Link>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {FORMAT_LABELS[product.format]} ·{' '}
                      <span className="tabular-nums">{formatDzd(unitPrice)}</span>
                    </p>

                    {exceedsStock && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#D21034] font-medium">
                        <span>
                          {product.stockQuantity <= 0
                            ? 'نفد المخزون حالياً'
                            : `الكمية المتاحة حالياً: ${product.stockQuantity} فقط`}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            product.stockQuantity <= 0
                              ? removeItem(product.id)
                              : updateQuantity(product.id, product.stockQuantity, maxQty)
                          }
                          className="underline font-bold"
                        >
                          {product.stockQuantity <= 0 ? 'إزالة من السلة' : 'تعديل للمتاح'}
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-4 mt-3">
                      <div className="inline-flex items-center border border-slate-300 rounded-lg">
                        <button
                          type="button"
                          aria-label={`إنقاص كمية ${product.title}`}
                          onClick={() => updateQuantity(product.id, quantity - 1, Math.max(1, maxQty))}
                          className="px-2.5 py-1 text-xs font-bold hover:bg-slate-50"
                        >
                          -
                        </button>
                        <span className="px-3 py-1 text-xs font-bold tabular-nums">{quantity}</span>
                        <button
                          type="button"
                          aria-label={`زيادة كمية ${product.title}`}
                          disabled={quantity >= maxQty}
                          onClick={() => updateQuantity(product.id, quantity + 1, maxQty)}
                          className="px-2.5 py-1 text-xs font-bold hover:bg-slate-50 disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(product.id)}
                        aria-label={`حذف ${product.title} من السلة`}
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-[#D21034]"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>

                  <div className="text-left shrink-0">
                    <span className="text-sm font-bold text-[#0F172A] tabular-nums">
                      {formatDzd(lineTotal)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-extrabold text-[#123B5D] mb-4">ملخص السلة</h2>
            <div className="space-y-3 text-sm pb-4 mb-4 border-b border-slate-100">
              <div className="flex justify-between">
                <span className="text-slate-600">المجموع الفرعي</span>
                <span className="font-bold tabular-nums">{formatDzd(subtotal)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>تكلفة التوصيل</span>
                <span>تُحسب عند اختيار الولاية</span>
              </div>
            </div>

            {hasStockConflict ? (
              <p className="text-xs text-[#D21034] font-medium mb-3">
                يرجى تعديل الكميات التي تتجاوز المخزون المتاح للمتابعة.
              </p>
            ) : (
              <Link
                to="/checkout"
                className="w-full inline-flex items-center justify-center px-5 py-3 bg-[#123B5D] text-white text-sm font-bold rounded-lg hover:bg-[#0B2740] transition-colors"
              >
                إتمام الطلب بدون تسجيل
              </Link>
            )}
            <Link
              to="/books"
              className="w-full inline-flex items-center justify-center mt-2.5 px-5 py-2.5 text-xs font-medium text-slate-600 hover:text-[#123B5D]"
            >
              مواصلة التصفح
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
