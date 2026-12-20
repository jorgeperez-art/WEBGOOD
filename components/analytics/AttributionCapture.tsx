"use client";

import { useEffect } from "react";
import { persistAttributionFromLocation } from "@/components/booking/attribution-client";

/** Guarda los UTM de la URL de llegada para todo el flujo de reserva. */
export function AttributionCapture() {
  useEffect(() => {
    persistAttributionFromLocation();
  }, []);
  return null;
}
