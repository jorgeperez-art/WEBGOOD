import { isTbc, site } from "@/content/site";

/** Dígitos internacionales (34689093755). Null mientras el número siga por confirmar. */
export function whatsappDigits(number: string): string | null {
  if (isTbc(number)) return null;
  let digits = number.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 9) digits = `34${digits}`;
  return digits || null;
}

/** Perfil wa.me sin mensaje, para fichas y datos estructurados. */
export function whatsappProfile(number: string): string | null {
  const digits = whatsappDigits(number);
  return digits ? `https://wa.me/${digits}` : null;
}

/** Enlace wa.me. Por defecto, el WhatsApp de Puerto. Null mientras el número siga por confirmar. */
export function whatsappUrl(message?: string, number: string = site.contact.whatsapp): string | null {
  const digits = whatsappDigits(number);
  if (!digits) return null;
  const text = encodeURIComponent(message ?? `Hola, os escribo desde la web de ${site.brand.name}.`);
  return `https://wa.me/${digits}?text=${text}`;
}
