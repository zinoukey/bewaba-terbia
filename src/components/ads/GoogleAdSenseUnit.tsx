import { useEffect, useRef } from 'react';
import type { AdSenseConfig, AdSenseFormat } from '../../types/domain';
import { isValidAdSenseClientId } from '../../lib/adsense';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

const ADSENSE_SCRIPT_ID = 'bewaba-adsense-script';
const ADSENSE_META_NAME = 'google-adsense-account';

export function useAdSenseHeadLoader(config: AdSenseConfig) {
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const validClient = config.enabled && isValidAdSenseClientId(config.clientId);
    const existingMeta = document.querySelector(`meta[name="${ADSENSE_META_NAME}"]`);

    if (!validClient) {
      if (existingMeta && existingMeta.getAttribute('data-bewaba-managed') === 'true') {
        existingMeta.remove();
      }
      return;
    }

    if (existingMeta) {
      existingMeta.setAttribute('content', config.clientId);
    } else {
      const meta = document.createElement('meta');
      meta.name = ADSENSE_META_NAME;
      meta.content = config.clientId;
      meta.setAttribute('data-bewaba-managed', 'true');
      document.head.appendChild(meta);
    }

    const expectedSrc = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(config.clientId)}`;
    const existingScript = document.getElementById(ADSENSE_SCRIPT_ID) as HTMLScriptElement | null;
    if (!existingScript || existingScript.src !== expectedSrc) {
      if (existingScript) existingScript.remove();

      const script = document.createElement('script');
      script.id = ADSENSE_SCRIPT_ID;
      script.async = true;
      script.src = expectedSrc;
      script.crossOrigin = 'anonymous';
      document.head.appendChild(script);
    }
  }, [config.enabled, config.clientId]);
}

interface GoogleAdSenseUnitProps {
  placement: 'bottom' | 'sidebar';
  clientId: string;
  slotId: string;
  format: AdSenseFormat;
  testMode: boolean;
  label?: string;
  className?: string;
}

export function GoogleAdSenseUnit({
  placement,
  clientId,
  slotId,
  format,
  testMode,
  label = 'إعلان',
  className = '',
}: GoogleAdSenseUnitProps) {
  const insRef = useRef<HTMLModElement | null>(null);
  const canPushRealUnit = isValidAdSenseClientId(clientId) && /^\d{6,20}$/.test(slotId);

  useEffect(() => {
    if (!canPushRealUnit || testMode) return;
    const el = insRef.current;
    if (!el || el.dataset.adInitialized === 'true') return;

    try {
      el.dataset.adInitialized = 'true';
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // Ignore AdSense blocked / ad-blocker errors safely
    }
  }, [canPushRealUnit, testMode, clientId, slotId, format]);

  const isSidebar = placement === 'sidebar';

  return (
    <aside
      aria-label={isSidebar ? 'مساحة إعلانية جانبية' : 'مساحة إعلانية أسفل الصفحة'}
      data-testid={`adsense-${placement}-slot`}
      className={`bg-white border border-slate-200 rounded-xl p-3 shadow-xs overflow-hidden ${className}`}
    >
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100 text-[11px] font-semibold text-slate-400">
        <span>{label || 'إعلان'}</span>
        <span dir="ltr" className="font-mono text-[10px]">
          {testMode ? 'AdSense · معاينة' : 'Google AdSense'}
        </span>
      </div>

      {testMode ? (
        <div
          className={`rounded-lg border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-center p-4 ${
            isSidebar ? 'min-h-[260px] lg:min-h-[540px]' : 'min-h-[96px]'
          }`}
        >
          <p className="text-xs font-bold text-[#123B5D]">
            {isSidebar ? 'مساحة إعلان Google AdSense الجانبي' : 'مساحة إعلان Google AdSense أسفل الصفحة'}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {isSidebar ? 'حجم متجاوب / عمودي (300×600)' : 'حجم متجاوب / أفقي (728×90)'}
          </p>
          <p className="text-[11px] font-mono text-slate-400 mt-2 break-all" dir="ltr">
            {clientId || 'ca-pub-xxxxxxxxxxxxxxxx'} {slotId ? `· slot ${slotId}` : ''}
          </p>
        </div>
      ) : (
        <div className={isSidebar ? 'min-h-[250px] lg:min-h-[540px]' : 'min-h-[90px]'}>
          <ins
            ref={insRef}
            className="adsbygoogle block w-full"
            style={{ display: 'block' }}
            data-ad-client={clientId}
            data-ad-slot={slotId}
            data-ad-format={format}
            data-full-width-responsive="true"
          />
        </div>
      )}
    </aside>
  );
}
