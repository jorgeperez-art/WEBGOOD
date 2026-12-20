"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";
import {
  ADS_PIXEL_ID,
  markMetaPixelReady,
  reactivateMetaPixel,
  revokeMetaConsent,
  trackPageView,
} from "@/lib/analytics/ads";
import { marketingAllowed, useConsent } from "@/lib/analytics/consent";

/**
 * Carga el Pixel de Meta solo si la persona ha aceptado las cookies de marketing.
 * PageView inicial va en el script de init; las navegaciones cliente disparan otro.
 * Si se revoca y se vuelve a aceptar, se reactiva fbq sin recargar el script.
 */
export function AdsPixel() {
  const consent = useConsent();
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);
  const allowed = Boolean(ADS_PIXEL_ID) && marketingAllowed(consent);

  useEffect(() => {
    if (consent === "denied" || consent === "undecided") {
      revokeMetaConsent();
      lastPath.current = null;
    }
  }, [consent]);

  useEffect(() => {
    if (!allowed) return;
    // Reaceptar: fbq sigue en memoria y el Script de Next puede no reejecutarse.
    reactivateMetaPixel();
  }, [allowed]);

  useEffect(() => {
    if (!allowed) return;
    if (lastPath.current === null) {
      lastPath.current = pathname;
      return;
    }
    if (lastPath.current !== pathname) {
      lastPath.current = pathname;
      trackPageView();
    }
  }, [allowed, pathname]);

  if (!allowed) return null;
  return (
    <Script
      id="ads-pixel"
      strategy="afterInteractive"
      onLoad={() => {
        markMetaPixelReady();
      }}
      onReady={() => {
        markMetaPixelReady();
      }}
    >
      {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('consent','grant');fbq('init','${ADS_PIXEL_ID}');fbq('track','PageView');window.__gvMetaPixelReady=true;window.dispatchEvent(new Event('gv-meta-pixel-ready'));`}
    </Script>
  );
}
