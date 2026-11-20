export type SupportedLocale = 'ar' | 'fr';

export interface LocalizationDictionary {
  brandName: string;
  brandSubtitle: string;
  nav: {
    books: string;
    library: string;
    tests: string;
    courses: string;
    articles: string;
    cart: string;
  };
  cta: {
    exploreBooks: string;
    testLevel: string;
    discoverPath: string;
  };
  currencySymbol: string;
}

export const LOCALE_STRINGS: Record<SupportedLocale, LocalizationDictionary> = {
  ar: {
    brandName: 'بوابة التربية',
    brandSubtitle: 'منصة التحضير والتكوين والتطوير المهني في قطاع التربية بالجزائر',
    nav: {
      books: 'الكتب والأدلة',
      library: 'المكتبة الرقمية',
      tests: 'الاختبارات',
      courses: 'التكوين',
      articles: 'المقالات',
      cart: 'السلة',
    },
    cta: {
      exploreBooks: 'اكتشف الكتب',
      testLevel: 'اختبر مستواك',
      discoverPath: 'اكتشف مسارك',
    },
    currencySymbol: 'دج',
  },
  fr: {
    brandName: 'Bewaba Tarbia',
    brandSubtitle: 'Plateforme de préparation aux concours et formation professionnelle en Algérie',
    nav: {
      books: 'Ouvrages',
      library: 'Bibliothèque numérique',
      tests: 'Tests interactifs',
      courses: 'Formations',
      articles: 'Articles',
      cart: 'Panier',
    },
    cta: {
      exploreBooks: 'Découvrir les livres',
      testLevel: 'Tester votre niveau',
      discoverPath: 'Découvrir votre parcours',
    },
    currencySymbol: 'DA',
  },
};
