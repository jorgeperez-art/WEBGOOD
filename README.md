# goodview · Centro óptico

Web de [goodview.es](https://goodview.es). Next.js (App Router), TypeScript y Tailwind CSS.

## Desarrollo

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # compilación de producción
npm run lint
```

## Datos del negocio

Los datos de cada tienda (dirección, horario, teléfono y el hueco de sucursal en el ERP) viven en
[`content/stores.ts`](content/stores.ts). El resto (servicios, marcas, textos) sigue en
[`content/site.ts`](content/site.ts). Lo que aún no está confirmado se escribe con `tbc("…")` y
la web lo muestra como `[… por confirmar]`. No se inventa ningún dato.

La reserva lee la agenda de goodview-erp y filtra por `erpBranchId` (`branch_id`).
Si esa columna aún no existe, Puerto sigue igual y Arona no enseña horas.
El horario de Arona sale de sus turnos; mientras no haya, la web pide escribir por WhatsApp.

## Identidad

- Colores y tipografía (Fustat) según el manual corporativo; tokens en `app/globals.css`.
- Logos en `components/ui/brand-paths.ts`, vectorizados desde los PNG oficiales. Si llegan los
  SVG originales, se sustituyen ahí.

## Reservas

El asistente de cita (`components/booking/Wizard.tsx`) llama a dos Server Actions
(`app/actions/booking.ts`): una calcula las horas libres y otra guarda la cita. Ambas hablan
solo con la interfaz `BookingProvider` (`lib/booking/provider.ts`):

- `supabase`: producción. Horario en `opening_hours`, bloqueos en `blocked_slots`, citas en `appointments`.
- `demo`: sin base de datos, para probar en local (horario de `site.ts`, citas en memoria).
- `calcom`: adaptador preparado para pasar a Cal.com en el futuro.

Protección: validación con Zod en el servidor, honeypot, límite de 5 intentos por IP cada
10 minutos y restricción en la base de datos que impide dos citas solapadas.
Emails con Resend: confirmación al cliente y aviso a la óptica (`lib/email/send.ts`).

### Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com) (región UE).
2. En **SQL Editor**, ejecuta `supabase/migrations/0001_reservas.sql` y después `supabase/seed.sql`.
3. Copia `SUPABASE_URL` y la `service_role key` (Project Settings → API) a las variables de entorno.

### Variables de entorno

Copia `.env.example` a `.env.local` y rellénalo. Sin variables de Supabase, en local se usa el modo `demo`.

Píxel de Meta: `NEXT_PUBLIC_ADS_PIXEL_ID` o `NEXT_PUBLIC_META_PIXEL_ID`. Si faltan, se usa `1943505056814682`.
Conversions API: `META_CAPI_ACCESS_TOKEN` (solo servidor). Sin token, la reserva no se bloquea.

Antes de guardar UTM en columnas y el embudo, aplica `supabase/migrations/0002_utm_and_funnel.sql` en el Supabase de las citas (agenda del ERP en producción).

## Tienda online

Catálogo en `/tienda`, fichas `/tienda/[slug]`, carrito y Stripe Checkout.
Lee el inventario del ERP (`ERP_SUPABASE_URL`). Agrupa la misma referencia de
Puerto, Arona y el almacén central. El `sale_price` es el precio final: no se suma IGIC.

Antes de producción, aplica en el **Supabase del ERP** (`wtcpsfrhhhcwidnhebda`):

1. `supabase/migrations/0003_tienda_web_up.sql`
2. `supabase/migrations/0004_web_description_up.sql` (columna `web_description` y vista `web_catalog_products`)
3. `supabase/migrations/0005_tienda_categorias_up.sql` (auto-publica `lentilla_color` y `solucion`)
4. `supabase/migrations/0006_cupones_web_up.sql` (cupones `discount_coupons`, columnas en `web_orders` y RPC `increment_coupon_usage`)
5. `supabase/migrations/0007_tienda_monturas_up.sql` (auto-publica `montura`; el SQL también está en `docs/web-catalog-monturas.sql`)
6. Para revertir: `0007_tienda_monturas_down.sql`, `0006_cupones_web_down.sql`, después `0005_tienda_categorias_down.sql`, `0004_web_description_down.sql` y `0003_tienda_web_down.sql`

Si `web_description` aún no existe, la tienda sigue funcionando: lee el catálogo sin esa columna y muestra un texto factual con marca, modelo y disponibilidad.

Variables nuevas: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `CANARIAS_SHIPPING_CENTS` (por defecto `0`).
Webhook de Stripe: `https://goodview.es/api/tienda/webhook`, evento `checkout.session.completed`.
Sin `STRIPE_SECRET_KEY` la web no se rompe: el pago muestra reserva por WhatsApp.

Publica solo stock activo con precio, de sol, monturas, lentillas, lentillas de color, líquidos y
soluciones (`sol`, `montura`, `lentilla`, `lentilla_color`, `liquido`, `solucion`). Accesorios
salen si `products.web_visible = true`. `web_visible = false` oculta cualquier ficha.
Nunca se publican lentes oftálmicas (`category = cristal`).
En `/tienda`, sin marca, el filtro inicial es Gafas de sol. Un enlace `?marca=` muestra todo el stock de esa marca.
Ningún producto sale en el catálogo, las páginas de marca ni la ficha si el grupo no tiene
al menos una foto (URL no vacía en `image_url` o `image_urls`). Si una sucursal del grupo
tiene foto, la ficha se publica con el stock combinado de las filas visibles.

## Estado

Hecho: base, home visual, servicios y reservas.
Pendiente: panel `/admin`, textos legales y cookies, SEO y `/llms.txt`, y despliegue en Vercel con goodview.es.
