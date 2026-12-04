import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export function AdUnit({ placement }: { placement: 'home' | 'app' }) {
  const { settings } = useStore();
  const location = useLocation();
  const adRef = useRef<HTMLModElement | null>(null);

  const slotId = placement === 'home' ? settings.adSlotHomeBanner : settings.adSlotAppPage;
  const isHiddenRoute = (settings.hiddenAdRoutes || []).some((route) =>
    location.pathname.startsWith(route)
  );
  const active =
    Boolean(settings.adsEnabled) &&
    Boolean(settings.adsensePublisherId) &&
    Boolean(slotId) &&
    !isHiddenRoute;

  useEffect(() => {
    if (!active || !settings.adsensePublisherId) return;
    const existingScript = document.querySelector('script[data-negm-adsense="true"]');
    if (!existingScript) {
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.dataset.negmAdsense = 'true';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        settings.adsensePublisherId
      )}`;
      document.head.appendChild(script);
    }
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // AdSense script still loading or blocked by browser extension
    }
  }, [active, settings.adsensePublisherId, slotId]);

  if (!active) return null;

  return (
    <div className="my-6 rounded-xl border border-slate-200 dark:border-white/8 bg-white/60 dark:bg-[#11141F]/60 p-3 text-center">
      <ins
        ref={adRef}
        className="adsbygoogle block"
        style={{ display: 'block' }}
        data-ad-client={settings.adsensePublisherId}
        data-ad-slot={slotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
