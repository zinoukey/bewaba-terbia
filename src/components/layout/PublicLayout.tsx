import React from 'react';
import { useLocation } from 'react-router-dom';
import { useCatalog } from '../../context/CatalogContext';
import {
  canRenderAdSenseSlot,
  normalizeAdSenseConfig,
  shouldRenderAdSenseOnRoute,
} from '../../lib/adsense';
import { GoogleAdSenseUnit, useAdSenseHeadLoader } from '../ads/GoogleAdSenseUnit';
import { Header } from './Header';
import { Footer } from './Footer';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { siteSettings } = useCatalog();
  const adsenseConfig = normalizeAdSenseConfig(siteSettings.adsenseConfig);

  useAdSenseHeadLoader(adsenseConfig);

  const allowAdsOnRoute = shouldRenderAdSenseOnRoute(pathname);
  const showSidebarAd =
    allowAdsOnRoute && canRenderAdSenseSlot(adsenseConfig, adsenseConfig.sidebarAd);
  const showBottomAd =
    allowAdsOnRoute && canRenderAdSenseSlot(adsenseConfig, adsenseConfig.bottomAd);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Header />

      {showSidebarAd ? (
        <div className="flex-1 w-full max-w-[1440px] mx-auto flex flex-col lg:flex-row items-stretch gap-6">
          <main className="flex-1 min-w-0 w-full">{children}</main>
          <div
            className={`${showBottomAd ? 'hidden lg:block' : 'block'} w-full lg:w-[300px] shrink-0 px-4 sm:px-6 lg:px-0 pb-4 lg:py-8 ${
              adsenseConfig.sidebarAd.position === 'right'
                ? 'lg:order-first lg:pr-4'
                : 'lg:order-last lg:pl-4'
            }`}
          >
            <div className="lg:sticky lg:top-24">
              <GoogleAdSenseUnit
                placement="sidebar"
                clientId={adsenseConfig.clientId}
                slotId={adsenseConfig.sidebarAd.slotId}
                format={adsenseConfig.sidebarAd.format}
                testMode={adsenseConfig.testMode}
                label={adsenseConfig.sidebarAd.label}
              />
            </div>
          </div>
        </div>
      ) : (
        <main className="flex-1">{children}</main>
      )}

      {showBottomAd && (
        <section
          aria-label="إعلان أسفل الصفحة"
          className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-8 -mb-6"
        >
          <GoogleAdSenseUnit
            placement="bottom"
            clientId={adsenseConfig.clientId}
            slotId={adsenseConfig.bottomAd.slotId}
            format={adsenseConfig.bottomAd.format}
            testMode={adsenseConfig.testMode}
            label={adsenseConfig.bottomAd.label}
          />
        </section>
      )}

      <Footer />
    </div>
  );
}
