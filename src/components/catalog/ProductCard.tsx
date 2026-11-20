import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ShoppingBag } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useCatalog } from '../../context/CatalogContext';
import { formatDzd, getDiscountedUnitPrice } from '../../lib/pricing';
import { AVAILABILITY_LABELS, FORMAT_LABELS, type Product } from '../../types/domain';
import { SafeImage } from '../common/SafeImage';

export function ProductCard({ product }: { product: Product }) {
  const { items, addItem } = useCart();
  const { promotions, categories } = useCatalog();
  const [added, setAdded] = useState(false);

  const category = categories.find((c) => c.id === product.categoryId);
  const { finalPrice, discountPerUnit } = getDiscountedUnitPrice(product, promotions);
  const inCartQty = items.find((it) => it.productId === product.id)?.quantity ?? 0;
  const maxStock = product.format === 'digital' ? 50 : product.stockQuantity;
  const isOutOfStock = product.format !== 'digital' && product.stockQuantity <= 0;
  const reachedCap = product.format !== 'digital' && inCartQty >= product.stockQuantity && product.stockQuantity > 0;

  const handleAdd = () => {
    if (isOutOfStock || reachedCap) return;
    addItem(product.id, 1, maxStock);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <Link
        to={`/books/${product.slug}`}
        className="block aspect-[3/4] bg-white border-b border-slate-100 p-2 overflow-hidden"
      >
        <SafeImage
          src={product.coverImage}
          alt={product.title}
          className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </Link>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
          <span>{category?.name || product.examType}</span>
          <span aria-hidden="true">·</span>
          <span>{FORMAT_LABELS[product.format]}</span>
        </div>

        <h3 className="text-base font-bold text-[#123B5D] leading-snug mb-2 line-clamp-2">
          <Link to={`/books/${product.slug}`} className="hover:text-[#2D8FCB] transition-colors">
            {product.title}
          </Link>
        </h3>

        <p className="text-xs text-slate-600 line-clamp-2 mb-4 flex-1">
          {product.shortDescription}
        </p>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-base font-bold text-[#0F172A] tabular-nums">
                {formatDzd(finalPrice)}
              </span>
              {discountPerUnit > 0 && (
                <span className="text-xs text-slate-400 line-through tabular-nums">
                  {formatDzd(product.price)}
                </span>
              )}
            </div>
            <p
              className={`text-xs mt-0.5 ${
                isOutOfStock
                  ? 'text-[#D21034] font-medium'
                  : product.availability === 'low_stock'
                  ? 'text-amber-700'
                  : 'text-[#006233]'
              }`}
            >
              {AVAILABILITY_LABELS[product.availability]}
            </p>
          </div>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleAdd}
            aria-label={`أضف ${product.title} إلى السلة`}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              isOutOfStock
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : added
                ? 'bg-[#006233] text-white'
                : 'bg-[#123B5D] text-white hover:bg-[#0B2740]'
            }`}
          >
            {added ? (
              <>
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>تمت الإضافة</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isOutOfStock ? 'غير متوفر' : 'أضف للسلة'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
