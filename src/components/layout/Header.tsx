import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, Search, ShoppingBag, X } from 'lucide-react';
import { useCart } from '../../context/CartContext';

export function Header() {
  const { totalQuantity } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap shrink-0 text-sm font-medium transition-colors py-1 border-b-2 ${
      isActive
        ? 'text-[#123B5D] border-[#D9A441]'
        : 'text-slate-600 border-transparent hover:text-[#123B5D]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark & Logo */}
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-[#123B5D] whitespace-nowrap shrink-0"
        >
          <img
            src="/assets/aistudio/___________________9b95d322.png"
            alt="شعار بوابة التربية"
            className="h-11 w-auto object-contain shrink-0"
          />
          <span className="hidden sm:inline">بوابة التربية</span>
        </Link>

        {/* Zone 2: Concise Navigation Links */}
        <nav aria-label="التنقل الرئيسي" className="hidden lg:flex items-center gap-7">
          <NavLink to="/books" className={navLinkClass}>
            الكتب والأدلة
          </NavLink>
          <NavLink to="/digital-library" className={navLinkClass}>
            المكتبة الرقمية
          </NavLink>
          <NavLink to="/tests" className={navLinkClass}>
            الاختبارات
          </NavLink>
          <NavLink to="/courses" className={navLinkClass}>
            التكوين
          </NavLink>
          <NavLink to="/articles" className={navLinkClass}>
            المقالات
          </NavLink>
        </nav>

        {/* Zone 3: Primary Action & Search */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label="فتح البحث في المنصة"
            aria-expanded={searchOpen}
            className="p-2.5 text-slate-600 hover:text-[#123B5D] rounded-lg hover:bg-slate-100 transition-colors"
          >
            <Search className="w-5 h-5" aria-hidden="true" />
          </button>

          <Link
            to="/cart"
            aria-label={`سلة التسوق، ${totalQuantity} عناصر`}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#123B5D] text-white text-sm font-medium rounded-lg hover:bg-[#0B2740] transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span>السلة</span>
            <span className="tabular-nums font-mono text-xs bg-white/15 px-1.5 py-0.5 rounded">
              {totalQuantity}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden p-2.5 text-slate-700 hover:bg-slate-100 rounded-lg"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Expandable Site-Wide Search Bar */}
      {searchOpen && (
        <div className="border-t border-slate-100 bg-slate-50 px-4 py-3">
          <form onSubmit={handleSearchSubmit} className="max-w-3xl mx-auto flex gap-2">
            <label htmlFor="header-search-input" className="sr-only">
              ابحث عن كتاب، مسابقة، مقالة أو مادة رقمية
            </label>
            <input
              id="header-search-input"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث عن كتاب، مسابقة توظيف، تشريع مدرسي، أو اختبار..."
              className="flex-1 bg-white border border-slate-300 rounded-lg px-4 py-2 text-sm text-slate-900 focus:border-[#2D8FCB]"
              autoFocus
            />
            <button
              type="submit"
              className="px-5 py-2 bg-[#123B5D] text-white text-sm font-medium rounded-lg hover:bg-[#0B2740] whitespace-nowrap"
            >
              بحث
            </button>
          </form>
        </div>
      )}

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <nav
          aria-label="قائمة الهاتف"
          className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2"
        >
          <Link
            to="/books"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            الكتب والأدلة
          </Link>
          <Link
            to="/digital-library"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            المكتبة الرقمية
          </Link>
          <Link
            to="/tests"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            الاختبارات التفاعلية
          </Link>
          <Link
            to="/courses"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            التكوين المهني
          </Link>
          <Link
            to="/articles"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            المقالات والتحديثات
          </Link>
          <Link
            to="/contact"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            اتصل بنا
          </Link>
        </nav>
      )}
    </header>
  );
}
