/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { EmptyState } from './components/common/StateViews';
import { AdminLayout, RequireAdmin, RequireAdminSection } from './components/layout/AdminLayout';
import { PublicLayout } from './components/layout/PublicLayout';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { CatalogProvider } from './context/CatalogContext';
import {
  AdminArticlesPage,
  AdminCoursesPage,
  AdminExamsPage,
  AdminLessonsPage,
  AdminQuestionsPage,
  AdminReportsPage,
} from './pages/admin/AdminLearningManagementPages';
import {
  AdminCategoriesPage,
  AdminDigitalAssetsPage,
  AdminPromotionsPage,
} from './pages/admin/AdminCatalogManagementPages';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminOrderDetailPage, AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminProductFormPage } from './pages/admin/AdminProductFormPage';
import { AdminProductsPage } from './pages/admin/AdminProductsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { ArticleDetailPage, ArticlesPage } from './pages/public/ArticlesPage';
import { BookDetailPage } from './pages/public/BookDetailPage';
import { BooksPage } from './pages/public/BooksPage';
import { CartPage } from './pages/public/CartPage';
import { CheckoutPage } from './pages/public/CheckoutPage';
import { CourseDetailPage } from './pages/public/CourseDetailPage';
import { CoursesPage } from './pages/public/CoursesPage';
import { DigitalLibraryPage } from './pages/public/DigitalLibraryPage';
import { HomePage } from './pages/public/HomePage';
import { AboutPage, ContactPage, FaqPage, PrivacyPage, TermsPage } from './pages/public/InfoPages';
import { OrderSuccessPage } from './pages/public/OrderSuccessPage';
import { SearchPage } from './pages/public/SearchPage';
import { TestAttemptPage } from './pages/public/TestAttemptPage';
import { TestsPage } from './pages/public/TestsPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function PublicShell() {
  return (
    <PublicLayout>
      <Outlet />
    </PublicLayout>
  );
}

function NotFoundPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-16">
      <EmptyState
        title="الصفحة غير موجودة"
        description="الرابط الذي طلبته غير متوفر أو تم نقله. يمكنك العودة إلى الصفحة الرئيسية أو تصفح الكتب."
        actionLabel="العودة إلى الرئيسية"
        actionTo="/"
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <CatalogProvider>
            <CartProvider>
              <ScrollToTop />
              <Routes>
                {/* Public Routes */}
                <Route element={<PublicShell />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/books" element={<BooksPage />} />
                  <Route path="/books/:slug" element={<BookDetailPage />} />
                  <Route path="/categories/:slug" element={<BooksPage />} />
                  <Route path="/search" element={<SearchPage />} />
                  <Route path="/cart" element={<CartPage />} />
                  <Route path="/checkout" element={<CheckoutPage />} />
                  <Route path="/order-success/:reference" element={<OrderSuccessPage />} />
                  <Route path="/track-order" element={<OrderSuccessPage />} />
                  <Route path="/digital-library" element={<DigitalLibraryPage />} />
                  <Route path="/tests" element={<TestsPage />} />
                  <Route path="/tests/:id" element={<TestAttemptPage />} />
                  <Route path="/courses" element={<CoursesPage />} />
                  <Route path="/courses/:slug" element={<CourseDetailPage />} />
                  <Route path="/articles" element={<ArticlesPage />} />
                  <Route path="/articles/:slug" element={<ArticleDetailPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/faq" element={<FaqPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>

                {/* Admin Auth & Protected Routes */}
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route
                  path="/admin"
                  element={
                    <RequireAdmin>
                      <AdminLayout />
                    </RequireAdmin>
                  }
                >
                  <Route index element={<Navigate to="/admin/dashboard" replace />} />
                  <Route path="dashboard" element={<RequireAdminSection section="dashboard"><AdminDashboardPage /></RequireAdminSection>} />
                  <Route path="products" element={<RequireAdminSection section="products"><AdminProductsPage /></RequireAdminSection>} />
                  <Route path="products/new" element={<RequireAdminSection section="products"><AdminProductFormPage /></RequireAdminSection>} />
                  <Route path="products/edit/:id" element={<RequireAdminSection section="products"><AdminProductFormPage /></RequireAdminSection>} />
                  <Route path="orders" element={<RequireAdminSection section="orders"><AdminOrdersPage /></RequireAdminSection>} />
                  <Route path="orders/:id" element={<RequireAdminSection section="orders"><AdminOrderDetailPage /></RequireAdminSection>} />
                  <Route path="categories" element={<RequireAdminSection section="categories"><AdminCategoriesPage /></RequireAdminSection>} />
                  <Route path="digital-assets" element={<RequireAdminSection section="digital_assets"><AdminDigitalAssetsPage /></RequireAdminSection>} />
                  <Route path="questions" element={<RequireAdminSection section="questions"><AdminQuestionsPage /></RequireAdminSection>} />
                  <Route path="exams" element={<RequireAdminSection section="exams"><AdminExamsPage /></RequireAdminSection>} />
                  <Route path="courses" element={<RequireAdminSection section="courses"><AdminCoursesPage /></RequireAdminSection>} />
                  <Route path="lessons" element={<RequireAdminSection section="lessons"><AdminLessonsPage /></RequireAdminSection>} />
                  <Route path="articles" element={<RequireAdminSection section="articles"><AdminArticlesPage /></RequireAdminSection>} />
                  <Route path="promotions" element={<RequireAdminSection section="promotions"><AdminPromotionsPage /></RequireAdminSection>} />
                  <Route path="settings" element={<RequireAdminSection section="settings"><AdminSettingsPage /></RequireAdminSection>} />
                  <Route path="reports" element={<RequireAdminSection section="reports"><AdminReportsPage /></RequireAdminSection>} />
                  <Route path="users" element={<RequireAdminSection section="users"><AdminUsersPage /></RequireAdminSection>} />
                </Route>
              </Routes>
            </CartProvider>
          </CatalogProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
