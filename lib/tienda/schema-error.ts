/** Detecta errores de PostgREST/Postgres cuando falta una columna o una relación. */
export function isMissingSchemaName(message: string | undefined, name: string): boolean {
  if (!message) return false;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(escaped, "i").test(message);
}
