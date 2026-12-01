import React, { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  FileCheck2,
  FileText,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Newspaper,
  Percent,
  Settings,
  ShieldCheck,
  ShoppingCart,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  ADMIN_ROLE_LABELS,
  canAccessAdminSection,
  type AdminSectionKey,
} from '../../lib/admin-tools';
import { applySeoMetadata } from '../../lib/seo';

const ADMIN_NAV: Array<{
  to: string;
  label: string;
  icon: LucideIcon;
  section: AdminSectionKey;
}> = [
  { to: '/admin/dashboard', label: 'لوحة القيادة', icon: LayoutDashboard, section: 'dashboard' },
  { to: '/admin/orders', label: 'الطلبات', icon: ShoppingCart, section: 'orders' },
  { to: '/admin/products', label: 'المنتجات والكتب', icon: BookOpen, section: 'products' },
  { to: '/admin/categories', label: 'التصنيفات', icon: FolderTree, section: 'categories' },
  { to: '/admin/digital-assets', label: 'المكتبة الرقمية (PDF)', icon: FileCheck2, section: 'digital_assets' },
  { to: '/admin/exam-documents', label: 'بنك الفروض والاختبارات PDF', icon: FileText, section: 'exam_documents' },
  { to: '/admin/articles', label: 'المقالات', icon: Newspaper, section: 'articles' },
  { to: '/admin/promotions', label: 'العروض والخصومات', icon: Percent, section: 'promotions' },
  { to: '/admin/reports', label: 'التقارير والرسائل', icon: BarChart3, section: 'reports' },
  { to: '/admin/settings', label: 'الإعدادات والتوصيل', icon: Settings, section: 'settings' },
  { to: '/admin/users', label: 'إدارة المشرفين', icon: ShieldCheck, section: 'users' },
];

export function RequireAdmin({ children }: { children?: React.ReactNode }) {
  const { user, isAdmin, authReady } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-sm text-slate-600">
        جاري التحقق من صلاحيات الإدارة...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return <Navigate to="/admin/login" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}

export function RequireAdminSection({
  section,
  children,
}: {
  section: AdminSectionKey;
  children: React.ReactNode;
}) {
  const { adminRole, adminPermissions } = useAuth();
  if (!canAccessAdminSection(adminRole, adminPermissions, section)) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 space-y-3 text-sm text-amber-900">
        <p className="font-bold">ليست لديك صلاحية الوصول إلى هذا القسم.</p>
        <Link to="/admin/dashboard" className="inline-block text-xs font-bold text-[#123B5D] hover:underline">
          العودة إلى لوحة القيادة
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}

export function AdminLayout() {
  const { user, adminRole, adminPermissions, signOutAdmin } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleNav = ADMIN_NAV.filter((item) =>
    canAccessAdminSection(adminRole, adminPermissions, item.section),
  );
  const canCreateProduct = canAccessAdminSection(adminRole, adminPermissions, 'products');
  const canManageDigital = canAccessAdminSection(adminRole, adminPermissions, 'digital_assets');
  const canCreateArticle = canAccessAdminSection(adminRole, adminPermissions, 'articles');

  useEffect(() => {
    applySeoMetadata({
      title: 'لوحة الإدارة — بوابة التربية',
      description: 'لوحة إدارة منصة بوابة التربية.',
      noIndex: true,
    });
  }, []);

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-[#123B5D] text-white'
        : 'text-slate-700 hover:bg-slate-100 hover:text-[#123B5D]'
    }`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-l border-slate-200 shrink-0">
        <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between">
          <Link to="/admin/dashboard" className="inline-flex items-center gap-2 text-sm font-extrabold text-[#123B5D]">
            <img
              src="/assets/aistudio/___________________9b95d322.png"
              alt="شعار بوابة التربية"
              className="h-9 w-auto object-contain shrink-0"
            />
            <span>إدارة بوابة التربية</span>
          </Link>
        </div>

        <nav aria-label="قائمة الإدارة" className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} className={navClass}>
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2">
          <p className="text-xs text-slate-500 truncate" title={user?.email ?? ''}>
            {user?.email}
          </p>
          {adminRole && (
            <span className="inline-block px-2 py-0.5 bg-blue-50 text-[#123B5D] rounded text-[11px] font-bold">
              {ADMIN_ROLE_LABELS[adminRole]}
            </span>
          )}
          <div className="flex items-center justify-between gap-2 pt-1">
            <Link to="/" className="text-xs font-medium text-[#2D8FCB] hover:underline">
              عرض المتجر
            </Link>
            <button
              type="button"
              onClick={() => void signOutAdmin()}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#D21034] hover:underline"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              خروج
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-white h-full border-l border-slate-200 flex flex-col p-3 overflow-y-auto">
            <div className="flex items-center justify-between px-2 pb-3 mb-3 border-b border-slate-100">
              <div className="inline-flex items-center gap-2">
                <img
                  src="/assets/aistudio/___________________9b95d322.png"
                  alt="شعار بوابة التربية"
                  className="h-8 w-auto object-contain shrink-0"
                />
                <span className="font-extrabold text-sm text-[#123B5D]">إدارة بوابة التربية</span>
              </div>
              <button
                type="button"
                aria-label="إغلاق القائمة"
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="space-y-1 flex-1">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={navClass}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={() => void signOutAdmin()}
              className="mt-4 w-full py-2 text-xs font-bold text-[#D21034] border border-red-200 rounded-lg"
            >
              تسجيل الخروج
            </button>
          </div>
          <div
            className="flex-1 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="فتح قائمة الإدارة"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-700"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-bold text-[#123B5D]">لوحة التحكم الإدارية</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {canManageDigital && (
              <Link
                to="/admin/digital-assets"
                className="px-3 py-1.5 bg-[#2D8FCB] text-white text-xs font-bold rounded-lg hover:bg-[#1E75AC] whitespace-nowrap"
              >
                + إضافة كتاب PDF
              </Link>
            )}
            {canCreateArticle && (
              <Link
                to="/admin/articles"
                className="px-3 py-1.5 bg-[#006233] text-white text-xs font-bold rounded-lg hover:bg-[#004d28] whitespace-nowrap"
              >
                + إضافة موضوع
              </Link>
            )}
            {canCreateProduct && (
              <Link
                to="/admin/products/new"
                className="px-3.5 py-1.5 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] whitespace-nowrap"
              >
                + إضافة منتج
              </Link>
            )}
            <Link
              to="/"
              className="hidden sm:inline text-xs font-medium text-slate-600 hover:text-[#123B5D] whitespace-nowrap"
            >
              الموقع العام
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
