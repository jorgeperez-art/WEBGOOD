"use client";

import { useSyncExternalStore } from "react";
import { site, storeById } from "@/content/site";
import { whatsappUrl } from "@/components/ui/WhatsApp";

/**
 * El botón flotante es el de Puerto de la Cruz.
 * Solo pasa al de otra tienda si el visitante la ha elegido en la reserva
 * (hoy no hay una página solo de Arona).
 */
let chosenStoreId: string | null = null;
const listeners = new Set<() => void>();

export function setFloatingWhatsAppStore(storeId: string | null) {
  chosenStoreId = storeId;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function WhatsAppButton() {
  const storeId = useSyncExternalStore(
    subscribe,
    () => chosenStoreId,
    () => null,
  );
  const store = storeId ? storeById(storeId) : undefined;
  // Puerto (o ninguna elección) deja el botón general como estaba.
  const override = store && store.id !== "puerto" ? store : null;
  const href = override
    ? whatsappUrl(
        `Hola, os escribo desde la web de ${site.brand.name}. Me interesa la tienda de ${override.name}.`,
        override.whatsapp,
      )
    : whatsappUrl();
  if (!href) return null;
  const label = override
    ? `WhatsApp de la tienda de ${override.name}`
    : "WhatsApp de la tienda de Puerto de la Cruz";
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      aria-label={label}
      className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-105 md:bottom-6 md:right-6"
    >
      <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor" aria-hidden="true">
        <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.5h-.01a9.43 9.43 0 0 1-4.8-1.31l-.35-.2-3.57.93.96-3.48-.23-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.89.99 6.67 2.77a9.38 9.38 0 0 1 2.76 6.68c0 5.21-4.24 9.44-9.44 9.44m8.04-17.48A11.3 11.3 0 0 0 12.05.69C5.78.69.68 5.79.68 12.06c0 2 .52 3.96 1.52 5.68L.59 23.31l5.7-1.5a11.33 11.33 0 0 0 5.75 1.47h.01c6.27 0 11.37-5.1 11.37-11.37 0-3.04-1.18-5.89-3.33-8.04" />
      </svg>
    </a>
  );
}
