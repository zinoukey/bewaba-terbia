import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { testFirestoreConnection } from '../lib/firebase';
import { SEED_SITE_SETTINGS } from '../data/seed-catalog';
import type {
  Article,
  Category,
  Course,
  DigitalAsset,
  Exam,
  ExamDocument,
  Lesson,
  Product,
  Promotion,
  Question,
  SiteSettings,
} from '../types/domain';

export interface PublicCatalogState {
  isFirestoreSeeded: boolean;
  categories: Category[];
  products: Product[];
  promotions: Promotion[];
  siteSettings: SiteSettings;
  digitalLibrary: DigitalAsset[];
  exams: Exam[];
  examDocuments: ExamDocument[];
  questions: Question[];
  courses: Course[];
  lessons: Lesson[];
  articles: Article[];
}

interface CatalogContextValue extends PublicCatalogState {
  loading: boolean;
  error: string | null;
  refreshCatalog: () => Promise<void>;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PublicCatalogState>({
    isFirestoreSeeded: false,
    categories: [],
    products: [],
    promotions: [],
    siteSettings: SEED_SITE_SETTINGS,
    digitalLibrary: [],
    exams: [],
    examDocuments: [],
    questions: [],
    courses: [],
    lessons: [],
    articles: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshCatalog = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch('/api/public/bootstrap');
      if (!res.ok) {
        throw new Error('فشل تحميل بيانات الكتالوج.');
      }
      const data = (await res.json()) as PublicCatalogState;
      setState({
        ...data,
        examDocuments: Array.isArray(data.examDocuments) ? data.examDocuments : [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر الاتصال بالخادم.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void testFirestoreConnection();
    void refreshCatalog();
  }, [refreshCatalog]);

  return (
    <CatalogContext.Provider value={{ ...state, loading, error, refreshCatalog }}>
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used inside CatalogProvider');
  return ctx;
}
