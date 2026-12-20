import { createHash } from "node:crypto";

/** SHA-256 en hex, como pide Meta para coincidencia avanzada. */
export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Email: recortar y minúsculas, luego SHA-256. Vacío → null. */
export function hashEmail(email: string | null | undefined): string | null {
  const normalized = email?.trim().toLowerCase() ?? "";
  if (!normalized || !normalized.includes("@")) return null;
  return sha256Hex(normalized);
}

/**
 * Teléfono: solo dígitos, con prefijo de país (España = 34 si son 9 cifras).
 * Meta pide el código de país y el hash SHA-256.
 */
export function normalizePhone(phone: string | null | undefined): string | null {
  let digits = (phone ?? "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 9) digits = `34${digits}`;
  if (digits.length < 8 || digits.length > 15) return null;
  return digits;
}

export function hashPhone(phone: string | null | undefined): string | null {
  const normalized = normalizePhone(phone);
  return normalized ? sha256Hex(normalized) : null;
}
