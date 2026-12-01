export type SupportedLocale = 'ar' | 'fr';

export interface LocalizationDictionary {
  brandName: string;
  brandSubtitle: string;
  nav: {
    books: string;
    examDocuments: string;
    library: string;
    articles: string;
    cart: string;
  };
  cta: {
    exploreBooks: string;
    discoverPath: string;
  };
  currencySymbol: string;
}

export const LOCALE_STRINGS: Record<SupportedLocale, LocalizationDictionary> = {
  ar: {
    brandName: 'بوابة التربية',
    brandSubtitle: 'منصة التحضير والتطوير المهني في قطاع التربية بالجزائر',
    nav: {
      books: 'الكتب والأدلة',
      examDocuments: 'بنك الاختبارات',
      library: 'المكتبة الرقمية',
      articles: 'المقالات',
      cart: 'السلة',
    },
    cta: {
      exploreBooks: 'اكتشف الكتب',
      discoverPath: 'اكتشف مسارك',
    },
    currencySymbol: 'دج',
  },
  fr: {
    brandName: 'Bewaba Tarbia',
    brandSubtitle: 'Plateforme de préparation aux concours et développement professionnel en Algérie',
    nav: {
      books: 'Ouvrages',
      examDocuments: 'Banque d’examens PDF',
      library: 'Bibliothèque numérique',
      articles: 'Articles',
      cart: 'Panier',
    },
    cta: {
      exploreBooks: 'Découvrir les livres',
      discoverPath: 'Découvrir votre parcours',
    },
    currencySymbol: 'DA',
  },
};
