/** PostgREST/Supabase devuelve como máximo 1.000 filas si no se pagina. */
export const CATALOG_PAGE_SIZE = 1000;

const MAX_PAGES = 100;

export type PageError = { message: string };

export type PageResult<T> = {
  data: T[] | null;
  error: PageError | null;
};

/**
 * Recorre todas las páginas de una consulta. `fetchPage` recibe índices inclusivos
 * al estilo de `.range(from, to)`.
 */
export async function collectPagedRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<PageResult<T>>,
  pageSize = CATALOG_PAGE_SIZE,
): Promise<PageResult<T>> {
  const rows: T[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * pageSize;
    const to = from + pageSize - 1;
    const { data, error } = await fetchPage(from, to);
    if (error) return { data: null, error };
    const chunk = data ?? [];
    rows.push(...chunk);
    if (chunk.length < pageSize) return { data: rows, error: null };
  }
  return { data: null, error: { message: "catalog pagination exceeded max pages" } };
}
