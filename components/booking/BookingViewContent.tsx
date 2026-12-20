"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackBookingViewContent } from "@/lib/analytics/ads";
import { trackFunnelStep } from "@/lib/analytics/funnel-client";
import { useConsent } from "@/lib/analytics/consent";

/** ViewContent de Meta al entrar en /cita/[tienda], solo con consentimiento de marketing. */
export function BookingViewContent({ storeName }: { storeName: string }) {
  const pathname = usePathname();
  const consent = useConsent();

  useEffect(() => {
    if (consent !== "granted") return;
    trackFunnelStep("view_booking_page", storeName);
  }, [consent, storeName]);

  useEffect(() => {
    if (consent !== "granted") return;
    trackBookingViewContent(storeName, pathname);
  }, [consent, pathname, storeName]);

  return null;
}
