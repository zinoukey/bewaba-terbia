import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, ShoppingBag } from 'lucide-react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { SafeImage } from '../../components/common/SafeImage';
import { EmptyState, LoadingState } from '../../components/common/StateViews';
import { ProductCard } from '../../components/catalog/ProductCard';
import { useCart } from '../../context/CartContext';
import { useCatalog } from '../../context/CatalogContext';
import { formatDzd, getDiscountedUnitPrice } from '../../lib/pricing';
import { applySeoMetadata } from '../../lib/seo';
import { AVAILABILITY_LABELS, FORMAT_LABELS } from '../../types/domain';

export function BookDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { products, categories, promotions, loading } = useCatalog();
  const { items, addItem } = useCart();

  const product = products.find((p) => p.slug === slug || p.id === slug);
  const [activeImage, setActiveImage] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    if (product) {
      setActiveImage(product.coverImage);
      setQuantity(1);
      applySeoMetadata({
        title: `${product.title} — بوابة التربية`,
        description: product.shortDescription,
        ogType: 'product',
        canonicalPath: `/books/${product.slug}`,
        structuredData: {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.title,
          description: product.shortDescription,
          offers: {
            '@type': 'Offer',
            priceCurrency: 'DZD',
            price: product.price,
            availability:
              product.stockQuantity > 0 || product.format === 'digital'
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
          },
        },
      });
    }
  }, [product]);

  if (loading && products.length === 0) {
    return <LoadingState message="جاري تحميل تفاصيل المرجع..." />;
  }

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <EmptyState
          title="المنتج غير موجود"
          description="قد يكون هذا المرجع غير منشور حالياً أو تم تغيير رابطه."
          actionLabel="العودة إلى الكتب"
          actionTo="/books"
        />
      </div>
    );
  }

  const category = categories.find((c) => c.id === product.categoryId);
  const { finalPrice, discountPerUnit, appliedPromoTitle } = getDiscountedUnitPrice(
    product,
    promotions,
  );
  const isOutOfStock = product.format !== 'digital' && product.stockQuantity <= 0;
  const inCartQty = items.find((it) => it.productId === product.id)?.quantity ?? 0;
  const maxStock = product.format === 'digital' ? 50 : product.stockQuantity;
  const remainingSelectable = Math.max(0, maxStock - inCartQty);
  const maxSelectable = Math.max(1, remainingSelectable);
  const gallery =
    product.gallery && product.gallery.length > 0 ? product.gallery : [product.coverImage];

  const relatedProducts = products
    .filter((p) => p.id !== product.id && p.isPublished && p.categoryId === product.categoryId)
    .slice(0, 3);

  const handleAddToCart = () => {
    if (isOutOfStock || remainingSelectable <= 0) return;
    addItem(product.id, Math.min(quantity, remainingSelectable), maxStock);
    setQuantity(1);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;
    if (remainingSelectable > 0) {
      addItem(product.id, Math.min(quantity, remainingSelectable), maxStock);
    }
    navigate('/checkout');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs
        items={[
          { label: 'الكتب والأدلة', to: '/books' },
          ...(category ? [{ label: category.name, to: `/categories/${category.slug}` }] : []),
          { label: product.title },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Gallery */}
        <div className="lg:col-span-5">
          <div className="aspect-[3/4] bg-white border border-slate-200 rounded-xl p-2 overflow-hidden mb-3">
            <SafeImage
              src={activeImage || product.coverImage}
              alt={product.title}
              loading="eager"
              className="w-full h-full object-contain"
            />
          </div>
          {gallery.length > 1 && (
            <div className="flex gap-2">
              {gallery.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImage(imgUrl)}
                  aria-label={`عرض الصورة ${idx + 1}`}
                  className={`w-16 h-20 rounded-lg overflow-hidden border-2 transition-colors ${
                    activeImage === imgUrl ? 'border-[#123B5D]' : 'border-slate-200'
                  }`}
                >
                  <SafeImage src={imgUrl} alt={`${product.title} ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="text-xs text-slate-500 mb-3 flex flex-wrap items-center gap-2">
            <span>{category?.name || 'مراجع تربوية'}</span>
            <span aria-hidden="true">·</span>
            <span>{FORMAT_LABELS[product.format]}</span>
            <span aria-hidden="true">·</span>
            <span>{product.edition}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] leading-snug mb-4">
            {product.title}
          </h1>

          <p className="text-sm text-slate-600 leading-relaxed mb-6">{product.shortDescription}</p>

          <div className="flex flex-wrap items-baseline gap-3 pb-6 mb-6 border-b border-slate-100">
            <span className="text-3xl font-extrabold text-[#0F172A] tabular-nums">
              {formatDzd(finalPrice)}
            </span>
            {discountPerUnit > 0 && (
              <>
                <span className="text-base text-slate-400 line-through tabular-nums">
                  {formatDzd(product.price)}
                </span>
                <span className="text-xs font-bold text-[#006233]">{appliedPromoTitle}</span>
              </>
            )}
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm mb-6">
            <div>
              <dt className="text-xs text-slate-500">الرتبة المستهدفة</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{product.targetRole}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">المسابقة / الامتحان</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{product.examType}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">حالة التوفر</dt>
              <dd
                className={`font-semibold mt-0.5 ${
                  isOutOfStock ? 'text-[#D21034]' : 'text-[#006233]'
                }`}
              >
                {AVAILABILITY_LABELS[product.availability]}
                {product.format !== 'digital' && product.stockQuantity > 0
                  ? ` (${product.stockQuantity} نسخة متاحة)`
                  : ''}
              </dd>
            </div>
            {product.pageCount > 0 && (
              <div>
                <dt className="text-xs text-slate-500">عدد الصفحات</dt>
                <dd className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {product.pageCount} صفحة
                </dd>
              </div>
            )}
          </dl>

          {product.format !== 'physical' && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-700 mb-6 leading-relaxed">
              ملاحظة التسليم الرقمي: تفتح النسخ الرقمية المدفوعة للتحميل بعد إتمام الطلب وتأكيد
              الدفع من طرف إدارة المنصة.
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center border border-slate-300 rounded-lg bg-white">
              <button
                type="button"
                aria-label="إنقاص الكمية"
                disabled={quantity <= 1 || isOutOfStock}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3.5 py-2.5 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                -
              </button>
              <span className="px-4 py-2.5 text-sm font-bold tabular-nums">{quantity}</span>
              <button
                type="button"
                aria-label="زيادة الكمية"
                disabled={quantity >= maxSelectable || isOutOfStock}
                onClick={() => setQuantity((q) => Math.min(maxSelectable, q + 1))}
                className="px-3.5 py-2.5 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={isOutOfStock || remainingSelectable <= 0}
              onClick={handleAddToCart}
              className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#123B5D] text-white text-sm font-bold rounded-lg hover:bg-[#0B2740] transition-colors disabled:bg-slate-200 disabled:text-slate-500"
            >
              {addedFeedback ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>تمت الإضافة إلى السلة</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {isOutOfStock
                      ? 'نفد المخزون'
                      : remainingSelectable <= 0
                      ? 'الحد المتاح في السلة'
                      : 'إضافة إلى السلة'}
                  </span>
                </>
              )}
            </button>

            {!isOutOfStock && (
              <button
                type="button"
                onClick={handleBuyNow}
                className="px-6 py-3 bg-[#D9A441] text-[#0F172A] text-sm font-bold rounded-lg hover:bg-[#c99535] transition-colors"
              >
                اطلب الآن
              </button>
            )}
          </div>

          {inCartQty > 0 && (
            <p className="mt-3 text-xs text-[#123B5D] font-medium">
              يوجد حالياً <span className="font-bold tabular-nums">{inCartQty}</span> من هذا المرجع في{' '}
              <Link to="/cart" className="underline text-[#2D8FCB]">
                سلة التسوق
              </Link>
              .
            </p>
          )}

          <div className="mt-8 pt-6 border-t border-slate-100">
            <h2 className="text-base font-bold text-[#123B5D] mb-2">الوصف التفصيلي</h2>
            <p className="text-sm text-slate-700 leading-loose whitespace-pre-line">
              {product.description}
            </p>
          </div>
        </div>
      </div>

      {relatedProducts.length > 0 && (
        <section className="mt-14 pt-10 border-t border-slate-200">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-extrabold text-[#123B5D]">مراجع ذات صلة</h2>
            <Link to="/books" className="text-sm font-bold text-[#2D8FCB]">
              تصفح الكل
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
