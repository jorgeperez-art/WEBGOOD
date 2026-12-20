"use client";

import Link from "next/link";
import { ADS_PIXEL_ID, revokeMetaConsent } from "@/lib/analytics/ads";
import { setConsent, useConsent } from "@/lib/analytics/consent";

const btn =
  "rounded-full border border-cobre px-5 py-2.5 text-[0.8125rem] font-medium uppercase tracking-[0.14em] text-cobre transition-colors hover:bg-cobre hover:text-papel";

/**
 * Aviso de cookies de marketing. Solo aparece si hay Pixel configurado. Aceptar y Rechazar pesan lo mismo.
 * TEXTO PROVISIONAL: lo debe revisar quien lleve lo legal antes de publicarlo (junto con /cookies).
 */
export function CookieBanner() {
  const consent = useConsent();
  if (!ADS_PIXEL_ID || consent !== "undecided") return null;
  return (
    <div
      role="dialog"
      aria-label="Cookies"
      className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-2xl rounded-foto border border-linea bg-papel p-5 shadow-lg md:bottom-6"
    >
      <p className="text-sm">
        Usamos cookies de Meta (Instagram y Facebook) para saber qué anuncios llevan a pedir cita. Solo se activan si
        las aceptas. Más información en la{" "}
        <Link href="/cookies" className="underline decoration-arena underline-offset-4">
          política de cookies
        </Link>
        .
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={btn} onClick={() => setConsent("granted")}>
          Aceptar
        </button>
        <button
          type="button"
          className={btn}
          onClick={() => {
            revokeMetaConsent();
            setConsent("denied");
          }}
        >
          Rechazar
        </button>
      </div>
    </div>
  );
}

/** Enlace del pie para cambiar la elección cuando se quiera. */
export function CookieSettingsLink() {
  if (!ADS_PIXEL_ID) return null;
  return (
    <button
      type="button"
      onClick={() => {
        revokeMetaConsent();
        setConsent("undecided");
      }}
      className="uppercase tracking-[0.14em] hover:text-cobre"
    >
      Preferencias de cookies
    </button>
  );
}
