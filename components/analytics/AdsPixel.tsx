"use client";

import Script from "next/script";
import { ADS_PIXEL_ID } from "@/lib/analytics/ads";
import { useConsent } from "@/lib/analytics/consent";

/** Carga el Pixel de Meta solo si hay ID configurado Y la persona ha aceptado las cookies de marketing. */
export function AdsPixel() {
  const consent = useConsent();
  if (!ADS_PIXEL_ID || consent !== "granted") return null;
  return (
    <Script id="ads-pixel" strategy="afterInteractive">
      {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${ADS_PIXEL_ID}');fbq('track','PageView');`}
    </Script>
  );
}
