import { ExternalLink } from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  ADSENSE_PUBLISHER_REGEX,
  ADSENSE_SLOT_REGEX,
  SPONSOR_URL_REGEX,
  type SiteConfig,
} from '../services/siteConfigService';

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export type AdPlacement = 'top' | 'results' | 'footer';

interface AdSenseHeadSyncProps {
  siteConfig: SiteConfig;
  isAdmin?: boolean;
}

/**
 * Dynamically loads the official Google AdSense script and account meta tag
 * only when ads are enabled, AdSense is selected, and a verified ca-pub-* ID is configured.
 * Suppresses AdSense tags for admins when adsHideForAdmins is enabled to protect policy compliance.
 */
export function AdSenseHeadSync({ siteConfig, isAdmin = false }: AdSenseHeadSyncProps) {
  const shouldLoadAdSense =
    siteConfig.adsEnabled &&
    (siteConfig.adsProvider === 'adsense' || siteConfig.adsProvider === 'both') &&
    ADSENSE_PUBLISHER_REGEX.test(siteConfig.adsensePublisherId) &&
    !(siteConfig.adsHideForAdmins && isAdmin);

  const publisherId = siteConfig.adsensePublisherId;

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const existingMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="google-adsense-account"][data-modshift-adsense="true"]',
    );
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-modshift-adsense="true"]',
    );

    if (!shouldLoadAdSense) {
      existingMeta?.remove();
      return;
    }

    if (existingMeta) {
      if (existingMeta.content !== publisherId) {
        existingMeta.content = publisherId;
      }
    } else {
      const meta = document.createElement('meta');
      meta.name = 'google-adsense-account';
      meta.content = publisherId;
      meta.setAttribute('data-modshift-adsense', 'true');
      document.head.appendChild(meta);
    }

    const expectedSrc = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
      publisherId,
    )}`;

    if (!existingScript || existingScript.src !== expectedSrc) {
      existingScript?.remove();
      const script = document.createElement('script');
      script.async = true;
      script.src = expectedSrc;
      script.crossOrigin = 'anonymous';
      script.setAttribute('data-modshift-adsense', 'true');
      document.head.appendChild(script);
    }
  }, [shouldLoadAdSense, publisherId]);

  return null;
}

interface AdBannerProps {
  placement: AdPlacement;
  siteConfig: SiteConfig;
  isAdmin?: boolean;
  allowSponsor?: boolean;
  className?: string;
}

function getSlotForPlacement(siteConfig: SiteConfig, placement: AdPlacement): string {
  switch (placement) {
    case 'top':
      return siteConfig.adsenseSlotTop;
    case 'results':
      return siteConfig.adsenseSlotResults;
    case 'footer':
      return siteConfig.adsenseSlotFooter;
  }
}

export function AdBanner({
  placement,
  siteConfig,
  isAdmin = false,
  allowSponsor = true,
  className = '',
}: AdBannerProps) {
  const pushedSlotRef = useRef<string | null>(null);

  const adsEnabled = siteConfig.adsEnabled;
  const usesAdSense =
    adsEnabled &&
    (siteConfig.adsProvider === 'adsense' || siteConfig.adsProvider === 'both');
  const usesSponsor =
    adsEnabled &&
    allowSponsor &&
    (siteConfig.adsProvider === 'custom' || siteConfig.adsProvider === 'both') &&
    siteConfig.sponsorBannerEnabled &&
    Boolean(siteConfig.sponsorTitle.trim()) &&
    SPONSOR_URL_REGEX.test(siteConfig.sponsorTargetUrl);

  const publisherId = siteConfig.adsensePublisherId;
  const slotId = getSlotForPlacement(siteConfig, placement);
  const validAdSenseUnit =
    usesAdSense &&
    ADSENSE_PUBLISHER_REGEX.test(publisherId) &&
    ADSENSE_SLOT_REGEX.test(slotId);

  const suppressedForAdmin = validAdSenseUnit && siteConfig.adsHideForAdmins && isAdmin;
  const renderLiveAdSense = validAdSenseUnit && !suppressedForAdmin;

  useEffect(() => {
    if (!renderLiveAdSense) return;
    const key = `${publisherId}:${slotId}:${placement}`;
    if (pushedSlotRef.current === key) return;
    pushedSlotRef.current = key;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // Ad blocker or AdSense script still loading
    }
  }, [renderLiveAdSense, publisherId, slotId, placement]);

  if (!adsEnabled) return null;
  if (!renderLiveAdSense && !suppressedForAdmin && !usesSponsor) {
    return null;
  }

  return (
    <aside
      aria-label="Sponsored placement"
      className={`space-y-3 ${className}`.trim()}
    >
      {renderLiveAdSense && (
        <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="mb-2 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
            Advertisement
          </p>
          <div className="min-h-[90px] w-full overflow-hidden">
            <ins
              className="adsbygoogle block"
              style={{ display: 'block' }}
              data-ad-client={publisherId}
              data-ad-slot={slotId}
              data-ad-format="auto"
              data-full-width-responsive="true"
            />
          </div>
        </div>
      )}

      {suppressedForAdmin && (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50/70 px-4 py-3 text-xs text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-zinc-400">
          Admin preview: AdSense <span className="font-mono">{placement}</span> slot (
          <span className="font-mono">{slotId}</span>) is active for visitors and hidden for your admin session.
        </div>
      )}

      {usesSponsor && (
        <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Sponsored · Partner Offer
            </p>
            <p className="mt-0.5 font-display text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              {siteConfig.sponsorTitle}
            </p>
            {siteConfig.sponsorDescription && (
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {siteConfig.sponsorDescription}
              </p>
            )}
          </div>
          <a
            href={siteConfig.sponsorTargetUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <span>{siteConfig.sponsorCtaLabel || 'Learn More'}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      )}
    </aside>
  );
}
