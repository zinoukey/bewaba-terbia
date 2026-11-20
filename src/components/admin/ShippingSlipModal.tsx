import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { buildShippingLabelHtml } from '../../lib/admin-tools';
import type { Order, SiteSettings } from '../../types/domain';

interface ShippingSlipModalProps {
  order: Order;
  siteSettings?: Partial<SiteSettings>;
  onClose: () => void;
}

export function ShippingSlipModal({ order, siteSettings, onClose }: ShippingSlipModalProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [printNote, setPrintNote] = useState<string | null>(null);

  const labelHtml = useMemo(
    () =>
      buildShippingLabelHtml(order, {
        brandName: siteSettings?.brandNameAr
          ? `${siteSettings.brandNameAr}${siteSettings.brandNameFr ? ` | ${siteSettings.brandNameFr}` : ''}`
          : undefined,
        contactPhone: siteSettings?.contactPhone,
        contactAddress: siteSettings?.contactAddress,
      }),
    [order, siteSettings],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handlePrint = () => {
    setPrintNote(null);
    const frameWindow = iframeRef.current?.contentWindow;
    if (!frameWindow) {
      setPrintNote('تعذر الوصول إلى إطار الطباعة؛ يرجى استخدام زر تنزيل البوليصة.');
      return;
    }
    try {
      frameWindow.focus();
      frameWindow.print();
    } catch {
      setPrintNote('قد تكون الطباعة مقيدة داخل هذا الإطار؛ يمكنك تنزيل ملف HTML وطباعته.');
    }
  };

  const handleDownloadHtml = () => {
    const blob = new Blob([labelHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shipping-slip-${order.orderReference}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shipping-slip-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="shipping-slip-title" className="text-base font-extrabold text-[#123B5D]">
              بوليصة الشحن — <span className="font-mono">{order.orderReference}</span>
            </h2>
            <p className="text-xs text-slate-500">
              {order.customerName} · {order.wilaya} ({order.commune})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740]"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              طباعة البوليصة
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 text-slate-800 text-xs font-bold rounded-lg hover:bg-slate-200"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              تنزيل HTML
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق نافذة بوليصة الشحن"
              className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {printNote && (
          <div className="px-5 py-2 bg-amber-50 border-b border-amber-200 text-amber-800 text-xs">
            {printNote}
          </div>
        )}

        <div className="flex-1 bg-slate-100 p-4 overflow-auto">
          <iframe
            ref={iframeRef}
            title={`بوليصة شحن ${order.orderReference}`}
            srcDoc={labelHtml}
            className="w-full min-h-[520px] bg-white border border-slate-200 rounded-xl"
          />
        </div>
      </div>
    </div>
  );
}
