/** Lee motivo, modelo y referencia de la URL de reserva (`/?motivo=...#reservar`). */

export function bookingReasonFromSearch(search: string, allowed: readonly string[]): string {
  const motivo = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get("motivo")?.trim() ?? "";
  return allowed.includes(motivo) ? motivo : "";
}

export function bookingNotesFromSearch(search: string): string {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const modelo = params.get("modelo")?.trim() ?? "";
  const ref = params.get("ref")?.trim() ?? "";
  const montura = params.get("montura")?.trim() ?? "";
  if (!modelo && !ref && !montura) return "";
  const identity = modelo || montura;
  const refBit = ref ? ` (ref. ${ref})` : "";
  return `Quiero graduar la montura ${identity}${refBit}.`;
}
