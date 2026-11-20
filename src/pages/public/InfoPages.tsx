import { useEffect, useState } from 'react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { useCatalog } from '../../context/CatalogContext';
import { applySeoMetadata } from '../../lib/seo';
import { submitContactMessage } from '../../services/api.service';

export function AboutPage() {
  const { siteSettings } = useCatalog();
  useEffect(() => {
    applySeoMetadata({
      title: 'عن بوابة التربية — Bewaba Tarbia',
      description: siteSettings.tagline,
    });
  }, [siteSettings.tagline]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <Breadcrumbs items={[{ label: 'عن المنصة' }]} />
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-10">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] mb-4">
          عن {siteSettings.brandNameAr}
        </h1>
        <p className="text-base text-slate-700 leading-loose whitespace-pre-line">
          {siteSettings.legalPages.aboutContent}
        </p>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { siteSettings } = useCatalog();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    applySeoMetadata({
      title: 'اتصل بنا — بوابة التربية',
      description: 'تواصل مع فريق بوابة التربية للاستفسارات والطلبات المؤسسية.',
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      await submitContactMessage({ name, email, phone, subject, message });
      setSent(true);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال الرسالة.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <Breadcrumbs items={[{ label: 'اتصل بنا' }]} />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h1 className="text-2xl font-extrabold text-[#123B5D] mb-3">بيانات التواصل</h1>
          <p className="text-sm text-slate-600 mb-6 leading-relaxed">
            للاستفسار عن الطلبات أو الكتب التربوية، يمكنكم مراسلتنا مباشرة عبر النموذج أو القنوات
            التالية:
          </p>
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">البريد الإلكتروني</dt>
              <dd className="font-bold text-slate-900 mt-0.5">{siteSettings.contactEmail}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">الهاتف</dt>
              <dd className="font-bold text-slate-900 mt-0.5 tabular-nums" dir="ltr">
                {siteSettings.contactPhone}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">العنوان</dt>
              <dd className="font-bold text-slate-900 mt-0.5">{siteSettings.contactAddress}</dd>
            </div>
          </dl>
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4"
        >
          <h2 className="text-xl font-extrabold text-[#123B5D]">أرسل رسالة</h2>

          {sent && (
            <div className="bg-emerald-50 border border-emerald-200 text-[#006233] rounded-lg p-3.5 text-sm font-medium">
              تم استلام رسالتك بنجاح، وسيتم الرد عليك في أقرب وقت.
            </div>
          )}
          {error && (
            <div className="bg-red-50 border border-red-200 text-[#D21034] rounded-lg p-3.5 text-sm font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="contact-name" className="block text-xs font-bold text-slate-700 mb-1">
                الاسم الكامل
              </label>
              <input
                id="contact-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="contact-phone" className="block text-xs font-bold text-slate-700 mb-1">
                رقم الهاتف (اختياري)
              </label>
              <input
                id="contact-phone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-left"
              />
            </div>
          </div>

          <div>
            <label htmlFor="contact-email" className="block text-xs font-bold text-slate-700 mb-1">
              البريد الإلكتروني (اختياري)
            </label>
            <input
              id="contact-email"
              type="email"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-left"
            />
          </div>

          <div>
            <label htmlFor="contact-subject" className="block text-xs font-bold text-slate-700 mb-1">
              الموضوع
            </label>
            <input
              id="contact-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="contact-message" className="block text-xs font-bold text-slate-700 mb-1">
              الرسالة
            </label>
            <textarea
              id="contact-message"
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={sending}
            className="px-6 py-2.5 bg-[#123B5D] text-white text-sm font-bold rounded-lg hover:bg-[#0B2740] disabled:bg-slate-300"
          >
            {sending ? 'جاري الإرسال...' : 'إرسال الرسالة'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function FaqPage() {
  const { siteSettings } = useCatalog();
  useEffect(() => {
    applySeoMetadata({
      title: 'الأسئلة الشائعة — بوابة التربية',
      description: 'إجابات عن أسئلة الطلب، التوصيل، الدفع، والمكتبة الرقمية.',
    });
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <Breadcrumbs items={[{ label: 'الأسئلة الشائعة' }]} />
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] mb-6">الأسئلة الشائعة</h1>
      <div className="space-y-4">
        {siteSettings.legalPages.faqItems.map((item, idx) => (
          <div key={idx} className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-bold text-[#123B5D] mb-2">{item.question}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{item.answer}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PrivacyPage() {
  const { siteSettings } = useCatalog();
  useEffect(() => {
    applySeoMetadata({
      title: 'سياسة الخصوصية — بوابة التربية',
      description: 'سياسة حماية المعطيات الشخصية واستخدام البيانات في بوابة التربية.',
    });
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <Breadcrumbs items={[{ label: 'سياسة الخصوصية' }]} />
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-10">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] mb-4">سياسة الخصوصية</h1>
        <p className="text-sm text-slate-700 leading-loose whitespace-pre-line">
          {siteSettings.legalPages.privacyContent}
        </p>
      </div>
    </div>
  );
}

export function TermsPage() {
  const { siteSettings } = useCatalog();
  useEffect(() => {
    applySeoMetadata({
      title: 'الشروط والأحكام — بوابة التربية',
      description: 'شروط البيع، التوصيل، واستخدام المواد الرقمية في بوابة التربية.',
    });
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <Breadcrumbs items={[{ label: 'الشروط والأحكام' }]} />
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-10">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] mb-4">الشروط والأحكام</h1>
        <p className="text-sm text-slate-700 leading-loose whitespace-pre-line">
          {siteSettings.legalPages.termsContent}
        </p>
      </div>
    </div>
  );
}
