/**
 * Estado de consentimiento sin APIs del navegador, para poder usarlo
 * en el servidor y en los tests.
 */
export type Consent = "granted" | "denied" | "undecided";

export function parseConsent(value: string | null | undefined): Consent {
  return value === "granted" || value === "denied" ? value : "undecided";
}

export function marketingAllowed(consent: Consent | "pending" | null | undefined): boolean {
  return consent === "granted";
}
