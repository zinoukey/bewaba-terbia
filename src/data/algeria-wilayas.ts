import type { WilayaDeliveryRule } from '../types/domain.ts';

interface RawWilaya {
  code: string;
  nameAr: string;
  nameFr: string;
  communes: string[];
}

const RAW_WILAYAS: RawWilaya[] = [
  { code: '01', nameAr: 'أدرار', nameFr: 'Adrar', communes: ['أدرار', 'رقان', 'تيميمون', 'أولف'] },
  { code: '02', nameAr: 'الشلف', nameFr: 'Chlef', communes: ['الشلف', 'تنس', 'وادي الفضة', 'أولاد فارس'] },
  { code: '03', nameAr: 'الأغواط', nameFr: 'Laghouat', communes: ['الأغواط', 'أفلو', 'عين ماضي', 'قصر الحيران'] },
  { code: '04', nameAr: 'أم البواقي', nameFr: 'Oum El Bouaghi', communes: ['أم البواقي', 'عين البيضاء', 'عين مليلة', 'مسكيانة'] },
  { code: '05', nameAr: 'باتنة', nameFr: 'Batna', communes: ['باتنة', 'بريكة', 'عين التوتة', 'آريس', 'مروانة'] },
  { code: '06', nameAr: 'بجاية', nameFr: 'Béjaïa', communes: ['بجاية', 'أقبو', 'سيدي عيش', 'الخراطة'] },
  { code: '07', nameAr: 'بسكرة', nameFr: 'Biskra', communes: ['بسكرة', 'طولقة', 'سيدي عقبة', 'زريبة الوادي'] },
  { code: '08', nameAr: 'بشار', nameFr: 'Béchar', communes: ['بشار', 'القنادسة', 'العبادلة', 'تاغيت'] },
  { code: '09', nameAr: 'البليدة', nameFr: 'Blida', communes: ['البليدة', 'بوفاريك', 'الأربعاء', 'موزاية', 'أولاد يعيش'] },
  { code: '10', nameAr: 'البويرة', nameFr: 'Bouira', communes: ['البويرة', 'الأخضرية', 'سور الغزلان', 'عين بسام'] },
  { code: '11', nameAr: 'تمنراست', nameFr: 'Tamanrasset', communes: ['تمنراست', 'تازروك', 'إدلس', 'أبلسة'] },
  { code: '12', nameAr: 'تبسة', nameFr: 'Tébessa', communes: ['تبسة', 'بئر العاتر', 'الشريعة', 'الونزة'] },
  { code: '13', nameAr: 'تلمسان', nameFr: 'Tlemcen', communes: ['تلمسان', 'مغنية', 'سبدو', 'الغزوات', 'الرمشي'] },
  { code: '14', nameAr: 'تيارت', nameFr: 'Tiaret', communes: ['تيارت', 'فرندة', 'السوقر', 'مهدية'] },
  { code: '15', nameAr: 'تيزي وزو', nameFr: 'Tizi Ouzou', communes: ['تيزي وزو', 'عزازقة', 'ذراع بن خدة', 'ذراع الميزان', 'الأربعاء ناث إيراثن'] },
  { code: '16', nameAr: 'الجزائر', nameFr: 'Alger', communes: ['الجزائر الوسطى', 'باب الوادي', 'حسين داي', 'بئر مراد رايس', 'باب الزوار', 'الشراقة', 'درارية', 'الرويبة'] },
  { code: '17', nameAr: 'الجلفة', nameFr: 'Djelfa', communes: ['الجلفة', 'عين وسارة', 'مسعد', 'حاسي بحبح'] },
  { code: '18', nameAr: 'جيجل', nameFr: 'Jijel', communes: ['جيجل', 'الطاهير', 'الميلية', 'العوانة'] },
  { code: '19', nameAr: 'سطيف', nameFr: 'Sétif', communes: ['سطيف', 'العلمة', 'عين ولمان', 'بوقاعة', 'عين أرنات'] },
  { code: '20', nameAr: 'سعيدة', nameFr: 'Saïda', communes: ['سعيدة', 'عين الحجر', 'يوب', 'أولاد إبراهيم'] },
  { code: '21', nameAr: 'سكيكدة', nameFr: 'Skikda', communes: ['سكيكدة', 'عزابة', 'القل', 'الحروش'] },
  { code: '22', nameAr: 'سيدي بلعباس', nameFr: 'Sidi Bel Abbès', communes: ['سيدي بلعباس', 'تلاغ', 'سفيزف', 'بن باديس'] },
  { code: '23', nameAr: 'عنابة', nameFr: 'Annaba', communes: ['عنابة', 'البوني', 'الحجار', 'برحال'] },
  { code: '24', nameAr: 'قالمة', nameFr: 'Guelma', communes: ['قالمة', 'وادي الزناتي', 'بوشقوف', 'حمام دباغ'] },
  { code: '25', nameAr: 'قسنطينة', nameFr: 'Constantine', communes: ['قسنطينة', 'الخروب', 'حامة بوزيان', 'عين عبيد', 'ديدوش مراد'] },
  { code: '26', nameAr: 'المدية', nameFr: 'Médéa', communes: ['المدية', 'البرواقية', 'قصر البخاري', 'تابلاط'] },
  { code: '27', nameAr: 'مستغانم', nameFr: 'Mostaganem', communes: ['مستغانم', 'عين تادلس', 'سيدي علي', 'حاسي ماماش'] },
  { code: '28', nameAr: 'المسيلة', nameFr: 'M\'Sila', communes: ['المسيلة', 'بوسعادة', 'سيدي عيسى', 'مقرة'] },
  { code: '29', nameAr: 'معسكر', nameFr: 'Mascara', communes: ['معسكر', 'تيغنيف', 'سيق', 'المحمدية'] },
  { code: '30', nameAr: 'ورقلة', nameFr: 'Ouargla', communes: ['ورقلة', 'حاسي مسعود', 'الرويسات', 'سيدي خويلد'] },
  { code: '31', nameAr: 'وهران', nameFr: 'Oran', communes: ['وهران', 'السانية', 'بئر الجير', 'أرزيو', 'عين الترك'] },
  { code: '32', nameAr: 'البيض', nameFr: 'El Bayadh', communes: ['البيض', 'بوقطب', 'الأبيض سيدي الشيخ', 'بريزينة'] },
  { code: '33', nameAr: 'إليزي', nameFr: 'Illizi', communes: ['إليزي', 'إن أمناس', 'برج عمر إدريس'] },
  { code: '34', nameAr: 'برج بوعريريج', nameFr: 'Bordj Bou Arréridj', communes: ['برج بوعريريج', 'رأس الوادي', 'المنصورة', 'برج غدير'] },
  { code: '35', nameAr: 'بومرداس', nameFr: 'Boumerdès', communes: ['بومرداس', 'بودواو', 'برج منايل', 'دلس', 'خميس الخشنة'] },
  { code: '36', nameAr: 'الطارف', nameFr: 'El Tarf', communes: ['الطارف', 'القالة', 'الذرعان', 'بوحجار'] },
  { code: '37', nameAr: 'تندوف', nameFr: 'Tindouf', communes: ['تندوف', 'أم العسل'] },
  { code: '38', nameAr: 'تيسمسيلت', nameFr: 'Tissemsilt', communes: ['تيسمسيلت', 'ثنية الحد', 'برج بونعامة', 'لرجام'] },
  { code: '39', nameAr: 'الوادي', nameFr: 'El Oued', communes: ['الوادي', 'قمار', 'الرباح', 'الرقيبة'] },
  { code: '40', nameAr: 'خنشلة', nameFr: 'Khenchela', communes: ['خنشلة', 'قايس', 'ششار', 'أولاد رشاش'] },
  { code: '41', nameAr: 'سوق أهراس', nameFr: 'Souk Ahras', communes: ['سوق أهراس', 'مداوروش', 'سدراتة', 'تاورة'] },
  { code: '42', nameAr: 'تيبازة', nameFr: 'Tipaza', communes: ['تيبازة', 'القليعة', 'حجوط', 'بواسماعيل', 'شرشال'] },
  { code: '43', nameAr: 'ميلة', nameFr: 'Mila', communes: ['ميلة', 'شلغوم العيد', 'فرجيوة', 'تاجنانت'] },
  { code: '44', nameAr: 'عين الدفلى', nameFr: 'Aïn Defla', communes: ['عين الدفلى', 'خميس مليانة', 'مليانة', 'العطاف'] },
  { code: '45', nameAr: 'النعامة', nameFr: 'Naâma', communes: ['النعامة', 'المشرية', 'عين الصفراء'] },
  { code: '46', nameAr: 'عين تموشنت', nameFr: 'Aïn Témouchent', communes: ['عين تموشنت', 'بني صاف', 'حمام بوحجر', 'العامرية'] },
  { code: '47', nameAr: 'غرداية', nameFr: 'Ghardaïa', communes: ['غرداية', 'متليلي', 'القرارة', 'بريان'] },
  { code: '48', nameAr: 'غليزان', nameFr: 'Relizane', communes: ['غليزان', 'وادي رهيو', 'مازونة', 'زمورة'] },
  { code: '49', nameAr: 'تيميمون', nameFr: 'Timimoun', communes: ['تيميمون', 'شروين', 'أوقروت'] },
  { code: '50', nameAr: 'برج باجي مختار', nameFr: 'Bordj Badji Mokhtar', communes: ['برج باجي مختار', 'تيمياوين'] },
  { code: '51', nameAr: 'أولاد جلال', nameFr: 'Ouled Djellal', communes: ['أولاد جلال', 'سيدي خالد', 'الدوسن'] },
  { code: '52', nameAr: 'بني عباس', nameFr: 'Béni Abbès', communes: ['بني عباس', 'إقلي', 'كرزاز'] },
  { code: '53', nameAr: 'عين صالح', nameFr: 'In Salah', communes: ['عين صالح', 'فقارة الزوى', 'عين غار'] },
  { code: '54', nameAr: 'عين قزام', nameFr: 'In Guezzam', communes: ['عين قزام', 'تين زواتين'] },
  { code: '55', nameAr: 'تقرت', nameFr: 'Touggourt', communes: ['تقرت', 'تماسين', 'المقارين', 'الطيبات'] },
  { code: '56', nameAr: 'جانت', nameFr: 'Djanet', communes: ['جانت', 'برج الحواس'] },
  { code: '57', nameAr: 'المغير', nameFr: 'El M\'Ghair', communes: ['المغير', 'جامعة', 'أم الطيور'] },
  { code: '58', nameAr: 'المنيعة', nameFr: 'El Meniaa', communes: ['المنيعة', 'حاسي الفحل', 'حاسي القارة'] },
];

export function buildDefaultWilayas(): WilayaDeliveryRule[] {
  return RAW_WILAYAS.map((w) => {
    const codeNum = parseInt(w.code, 10);
    const isCenter = w.code === '16' || w.code === '09' || w.code === '35' || w.code === '42';
    const isDeepSouth = [1, 8, 11, 33, 37, 49, 50, 52, 53, 54, 56].includes(codeNum);
    return {
      code: w.code,
      nameAr: w.nameAr,
      nameFr: w.nameFr,
      homeDeliveryFee: isCenter ? 450 : isDeepSouth ? 1100 : 650,
      stopDeskFee: isCenter ? 300 : isDeepSouth ? 750 : 450,
      estimatedDaysText: isCenter ? '1-2 أيام عمل' : isDeepSouth ? '4-6 أيام عمل' : '2-4 أيام عمل',
      isAvailable: true,
      communes: w.communes,
    };
  });
}
