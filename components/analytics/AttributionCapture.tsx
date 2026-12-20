"use client";

import { useEffect } from "react";
import { persistAttributionFromLocation } from "@/components/booking/attribution-client";
import { useConsent } from "@/lib/analytics/consent";
import { marketingTrackingAllowed } from "@/lib/analytics/marketing-gate";

/**
 * Guarda los UTM solo si hay consentimiento de marketing.
 * Al aceptar en la landing, captura la URL actual para no perder la campaña.
 */
export function AttributionCapture() {
  const consent = useConsent();
  useEffect(() => {
    if (!marketingTrackingAllowed(consent)) return;
    persistAttributionFromLocation();
  }, [consent]);
  return null;
}
