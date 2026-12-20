/**
 * Tiendas de goodview. ÚNICO sitio para rellenar los datos de cada una.
 *
 * Lo que falta se escribe con tbc("…") y la web lo enseña como
 * "[… por confirmar]". No inventar dirección, teléfono, horario, precio ni servicio.
 *
 * --- Arona: qué falta (TODO / PENDIENTE) ---
 * Dirección confirmada (8-12-2026): Av. Antonio Domínguez, 20, 38632 Arona.
 * El enlace de Maps es una búsqueda con esa dirección, no un local verificado.
 * Teléfono confirmado (8-12-2026): 922 790 337. No es WhatsApp.
 * WhatsApp confirmado (8-12-2026): 689 093 755 (wa.me/34689093755). Es otro número.
 * Horario confirmado: lunes a viernes 9:30–13:00 y 16:30–20:00; sábados 9:00–13:30; domingos cerrado.
 * Registro sanitario confirmado: Puerto de la Cruz 9974, Arona 1443.
 * Siguen sin confirmar:
 * - geo (latitud y longitud), si se quiere el mapa preciso
 * - email (solo si Arona tiene un correo propio; no copiar el de Puerto sin confirmarlo)
 *
 * erpBranchId y erpBranchSlug salen de goodview-erp (PR de sucursales).
 * La web filtra turnos, citas y días bloqueados por branch_id.
 * Si esa columna todavía no existe, Puerto sigue sin filtrar y Arona no enseña horas.
 */

export const TBC_SUFFIX = "por confirmar";

export const tbc = (label: string) => `[${label} ${TBC_SUFFIX}]`;

export const isTbc = (value: string | null | undefined): boolean =>
  value == null || value.endsWith(`${TBC_SUFFIX}]`);

export type Weekday = "Mo" | "Tu" | "We" | "Th" | "Fr" | "Sa" | "Su";

export type StoreHours = { days: Weekday[]; opens: string; closes: string };

export type StoreAgenda = "unica" | "pendiente" | "sucursal";

export type Store = {
  id: "puerto" | "arona";
  /** Nombre del lugar, tal como lo ve el cliente. */
  name: string;
  /** Qué hay en esa tienda. Solo hechos confirmados. */
  offer: string;
  /** Fecha de apertura ya confirmada, en texto para la web. null si la tienda ya estaba abierta. */
  opensLabel: string | null;
  hasWorkshop: boolean;
  address: {
    street: string;
    postalCode: string;
    city: string;
    region: string;
    country: string;
  };
  /** Número de registro sanitario del centro. */
  sanitaryRegistry: string;
  geo: null | { lat: number; lng: number };
  phone: string;
  whatsapp: string;
  whatsappLabel: string;
  email: string;
  mapsUrl: string | null;
  openingHours: StoreHours[];
  hoursLabel: string;
  /**
   * "unica": esta tienda es la agenda que goodview-erp tiene hoy (sin filtrar por sucursal).
   * "pendiente": aún no hay sucursal en el ERP; no se consulta ni se escribe.
   * "sucursal": solo cuando erpBranchId sea el id real que devuelva el ERP.
   */
  agenda: StoreAgenda;
  /** Uuid de branches.id en goodview-erp. */
  erpBranchId: string | null;
  /** Slug de branches.slug en goodview-erp. */
  erpBranchSlug: string | null;
};

export const stores = [
  {
    id: "puerto",
    name: "Puerto de la Cruz",
    offer: "Gabinete, venta y taller",
    opensLabel: null,
    hasWorkshop: true,
    address: {
      street: "Calle Blanco, 1",
      postalCode: "38400",
      city: "Puerto de la Cruz",
      region: "Santa Cruz de Tenerife",
      country: "ES",
    },
    sanitaryRegistry: "9974",
    geo: null,
    phone: "922 31 41 85",
    /** Confirmado por Jorge (1-12-2026): móvil de la óptica, también atiende por WhatsApp. */
    whatsapp: "649 27 17 44",
    whatsappLabel: "Escríbenos también por WhatsApp: te atendemos por este canal.",
    email: "hola@goodview.es",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Calle+Blanco+1,+38400+Puerto+de+la+Cruz",
    /** Horario de la tienda (hora de Canarias). La consulta del óptico sale de la agenda del ERP. */
    openingHours: [
      { days: ["Mo", "Tu", "We", "Th", "Fr"], opens: "09:30", closes: "20:30" },
      { days: ["Sa"], opens: "10:00", closes: "14:00" },
    ],
    hoursLabel: "Lunes a viernes 9:30 – 20:30 · Sábados 10:00 – 14:00",
    agenda: "sucursal",
    erpBranchId: "11111111-1111-4111-8111-111111111111",
    erpBranchSlug: "puerto-de-la-cruz",
  },
  {
    id: "arona",
    name: "Arona",
    offer: "Gabinete y venta",
    opensLabel: "Desde el 9 de diciembre de 2026",
    /** La cita de taller se puede pedir en esta tienda. */
    hasWorkshop: true,
    address: {
      /** Confirmada por Jorge (8-12-2026). */
      street: "Av. Antonio Domínguez, 20",
      postalCode: "38632",
      city: "Arona",
      region: "Santa Cruz de Tenerife",
      country: "ES",
    },
    sanitaryRegistry: "1443",
    geo: null,
    /** Confirmado por Jorge (8-12-2026). Fijo de la tienda. No es WhatsApp. */
    phone: "922 790 337",
    /** Confirmado por Jorge (8-12-2026). Móvil de WhatsApp, distinto del fijo. */
    whatsapp: "689 093 755",
    whatsappLabel: "Escríbenos también por WhatsApp: te atendemos por este canal.",
    email: tbc("Correo de Arona"),
    /** Búsqueda en Google Maps con la dirección confirmada. No es una ficha de local verificada. */
    mapsUrl:
      "https://www.google.com/maps/search/?api=1&query=Av.+Antonio+Dom%C3%ADnguez+20,+38632+Arona,+Santa+Cruz+de+Tenerife",
    /** Horario de la tienda (hora de Canarias). Distinto al de Puerto. Domingos cerrado. */
    openingHours: [
      { days: ["Mo", "Tu", "We", "Th", "Fr"], opens: "09:30", closes: "13:00" },
      { days: ["Mo", "Tu", "We", "Th", "Fr"], opens: "16:30", closes: "20:00" },
      { days: ["Sa"], opens: "09:00", closes: "13:30" },
    ],
    hoursLabel: "Lunes a viernes 9:30 – 13:00 y 16:30 – 20:00 · Sábados 9:00 – 13:30 · Domingos cerrado",
    agenda: "sucursal",
    erpBranchId: "22222222-2222-4222-8222-222222222222",
    erpBranchSlug: "arona",
  },
] as const satisfies readonly Store[];

export type StoreId = (typeof stores)[number]["id"];

export const puerto = stores[0];

export const storeById = (id: string | null | undefined) => stores.find((store) => store.id === id);

/** La tienda puede pedir cita cuando tiene el id de sucursal del ERP. */
export function storeBooksOnline(store: Store): boolean {
  return !!store.erpBranchId && !isTbc(store.erpBranchId);
}

/** Enlace tel: con prefijo +34. Null mientras el número siga por confirmar. */
export function phoneTel(phone: string): string | null {
  if (isTbc(phone)) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 9) digits = `34${digits}`;
  return digits ? `tel:+${digits}` : null;
}

/** "+34 922 790 337" a partir del número local. Null si aún no está confirmado. */
export function phoneInternational(phone: string): string | null {
  if (isTbc(phone)) return null;
  const trimmed = phone.trim();
  if (trimmed.startsWith("+")) return trimmed;
  return `+34 ${trimmed}`;
}

/** Dirección visible. Si la calle no está confirmada, no se finge una dirección completa. */
export function addressLine(store: Store): string {
  const { street, postalCode, city } = store.address;
  if (isTbc(street)) return `${street} · ${city}`;
  return `${street}, ${postalCode} ${city}`;
}

/** Texto del registro sanitario, para ponerlo junto a la dirección. */
export function sanitaryRegistryLine(store: Pick<Store, "sanitaryRegistry">): string {
  return `N.º de registro sanitario: ${store.sanitaryRegistry}`;
}
