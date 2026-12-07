/**
 * Tiendas de goodview. ÚNICO sitio para rellenar los datos de cada una.
 *
 * Lo que falta se escribe con tbc("…") y la web lo enseña como
 * "[… por confirmar]". No inventar dirección, teléfono, horario, precio ni servicio.
 *
 * --- Arona: qué falta (TODO / PENDIENTE) ---
 * - address.street
 * - address.postalCode
 * - geo (latitud y longitud), si se quiere el mapa preciso
 * - phone
 * - whatsapp
 * - email (solo si Arona tiene un correo propio; no copiar el de Puerto sin confirmarlo)
 * - mapsUrl
 * - openingHours y hoursLabel (el horario de tienda es distinto al de Puerto: no reutilizar el de Puerto)
 * - erpBranchId
 *
 * erpBranchId: el ERP (goodview-erp) hoy NO tiene sucursales. Hay una sola agenda
 * (horario, turnos de óptico y citas) y es la de Puerto de la Cruz. No pongas aquí
 * un identificador inventado.
 *
 * Cuando el ERP guarde la sucursal en turnos, citas, días bloqueados y horario,
 * pega el id real en erpBranchId. Con solo pegarlo, Arona NO empieza a reservar:
 * esta versión de la web solo abre la agenda "unica" (Puerto) y no filtra por un
 * id, para no mezclar las citas de Arona con las de Puerto. Hay que conectar ese
 * id en el código cuando el ERP ya lo tenga. Mientras agenda sea "pendiente",
 * la web no pide ni guarda citas de Arona.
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
  /**
   * TODO/PENDIENTE. Identificador de sucursal en goodview-erp.
   * null = el ERP todavía no tiene sucursales. No inventar un id.
   */
  erpBranchId: string | null;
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
    /**
     * La agenda de goodview-erp es, hoy, esta tienda. No hay id de sucursal:
     * la web lee turnos y citas tal cual, sin filtrar.
     */
    agenda: "unica",
    erpBranchId: null,
  },
  {
    id: "arona",
    name: "Arona",
    offer: "Gabinete y venta. Sin taller",
    opensLabel: "Desde el 9 de diciembre de 2026",
    hasWorkshop: false,
    address: {
      street: tbc("Dirección de Arona"),
      postalCode: tbc("Código postal de Arona"),
      city: "Arona",
      region: "Santa Cruz de Tenerife",
      country: "ES",
    },
    geo: null,
    phone: tbc("Teléfono de Arona"),
    whatsapp: tbc("WhatsApp de Arona"),
    whatsappLabel: "Escríbenos también por WhatsApp: te atendemos por este canal.",
    email: tbc("Correo de Arona"),
    mapsUrl: null,
    /** El horario es distinto al de Puerto y aún no está confirmado. No rellenar con el de Puerto. */
    openingHours: [],
    hoursLabel: tbc("Horario de Arona"),
    agenda: "pendiente",
    /** TODO/PENDIENTE: id real de la sucursal en goodview-erp. No inventar. */
    erpBranchId: null,
  },
] as const satisfies readonly Store[];

export type StoreId = (typeof stores)[number]["id"];

export const puerto = stores[0];

export const storeById = (id: string | null | undefined) => stores.find((store) => store.id === id);

/**
 * true solo para la agenda única del ERP (hoy, Puerto de la Cruz).
 * Aunque se rellene erpBranchId, una tienda "pendiente" o "sucursal" sigue
 * cerrada: el ERP aún no distingue sucursales y esta web no escribe citas
 * de Arona en la agenda de Puerto.
 */
export function storeBooksOnline(store: Store): boolean {
  return store.agenda === "unica";
}

/** Dirección visible. Si la calle no está confirmada, no se finge una dirección completa. */
export function addressLine(store: Store): string {
  const { street, postalCode, city } = store.address;
  if (isTbc(street)) return `${street} · ${city}`;
  return `${street}, ${postalCode} ${city}`;
}
