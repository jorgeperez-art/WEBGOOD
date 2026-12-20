/** Cookies de Meta que el píxel escribe tras el consentimiento de marketing. */
export const META_PIXEL_COOKIES = ["_fbp", "_fbc"] as const;

/**
 * Dominios a probar al borrar cookies: host actual y padres hasta el apex.
 * Incluye la variante con punto inicial, que usan algunos navegadores.
 */
export function cookieDomainVariants(hostname: string): Array<string | undefined> {
  const host = hostname.trim().toLowerCase().replace(/^\./, "");
  const variants = new Set<string | undefined>([undefined]);
  if (!host) return [...variants];
  variants.add(host);
  variants.add(`.${host}`);
  const parts = host.split(".").filter(Boolean);
  for (let i = 1; i < parts.length - 1; i++) {
    const parent = parts.slice(i).join(".");
    variants.add(parent);
    variants.add(`.${parent}`);
  }
  return [...variants];
}

/** Asignaciones `document.cookie` para caducar `_fbp` y `_fbc`. */
export function metaCookieExpireAssignments(hostname: string): string[] {
  const assignments: string[] = [];
  for (const name of META_PIXEL_COOKIES) {
    for (const domain of cookieDomainVariants(hostname)) {
      const domainPart = domain ? `; domain=${domain}` : "";
      assignments.push(`${name}=; path=/; max-age=0${domainPart}`);
    }
  }
  return assignments;
}

/** Borra `_fbp` y `_fbc` en el host actual y en el dominio padre. */
export function clearMetaPixelCookies(
  hostname = typeof window === "undefined" ? "" : window.location.hostname,
  write: (value: string) => void = (value) => {
    document.cookie = value;
  },
) {
  for (const assignment of metaCookieExpireAssignments(hostname)) write(assignment);
}
