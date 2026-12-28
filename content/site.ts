/**
 * Datos del negocio que no son de una tienda concreta (marca, servicios, textos).
 *
 * Las tiendas —dirección, teléfono, horario y hueco de sucursal en el ERP—
 * viven en content/stores.ts. Es el único sitio para rellenar Arona.
 *
 * Regla: no se inventa ningún dato. Lo que falta se marca con `tbc()` y se
 * muestra en la web como "[… por confirmar]" hasta que se rellene.
 */

import { puerto, tbc, type Store } from "./stores";

export { tbc, isTbc, stores, storeById, storeBooksOnline, addressLine, phoneTel, phoneInternational } from "./stores";
export type { Store, StoreId } from "./stores";

/** Un enlace del menú: una sección de la portada, o una página propia si lleva href. */
export type NavItem = { id: SectionId; label: string; href?: string };
export type SectionId = "inicio" | "marcas" | "tienda" | "novedades" | "servicios" | "reservar" | "visitanos";

export const site = {
  brand: {
    name: "goodview",
    descriptor: "Centro óptico",
    claim: "Enfocar lo importante",
  },
  /** Textos de "Quiénes somos", sacados del manual de marca. */
  about: {
    short:
      "goodview, centros ópticos en Tenerife: Puerto de la Cruz y Arona. Rigor profesional y trato cercano para cuidar tu vista. Reserva tu cita online.",
    long: [
      "goodview es un centro óptico en Tenerife, con tienda en Puerto de la Cruz y, desde el 9 de diciembre de 2026, en Arona.",
      "En un mundo de pantallas, prisas y estímulos, la vista es uno de nuestros sentidos más exigidos, y cuidarla es también una forma de bienestar.",
      "Por eso ponemos el foco en cada persona. Una óptica actual y técnicamente sólida, con una forma de trabajar cálida, cercana y honesta.",
    ],
    principles: ["Escuchamos antes de recomendar", "Analizamos antes de prescribir", "Acompañamos antes de vender"],
    team: tbc("Equipo y titulaciones"),
  },
  legal: {
    name: "Holding Of Business Goodviews S.L.",
    cif: "B93927137",
    registeredAddress: tbc("Domicilio social"),
  },
  url: "https://goodview.es",
  locale: "es_ES",
  /**
   * Datos de contacto de Puerto de la Cruz. Se mantienen aquí porque el correo
   * de avisos, el modo demo y el horario de reserva de respaldo siguen siendo
   * los de esta tienda. Arona está en content/stores.ts.
   */
  contact: {
    address: puerto.address,
    geo: puerto.geo,
    phone: puerto.phone,
    whatsapp: puerto.whatsapp,
    whatsappLabel: puerto.whatsappLabel,
    email: puerto.email,
    mapsUrl: puerto.mapsUrl,
    social: [] as { network: string; url: string }[],
  },
  /** Horario de la tienda de Puerto. La consulta del óptico sale de la agenda del ERP. */
  openingHours: puerto.openingHours,
  hoursLabel: puerto.hoursLabel,
  /** Texto aprobado por Jorge (1-12-2026) para la consulta del óptico-optometrista. */
  bookingLabel: "Solo con cita previa. Reserva tu cita online y elige entre las horas disponibles.",
  /** Servicios confirmados, agrupados para la web. Cada grupo tiene su página en /servicios/[slug]. */
  services: [
    {
      slug: "examenes-salud-visual",
      title: "Exámenes y salud visual",
      intro:
        "Una revisión completa para saber cómo ves y cómo están tus ojos. Medimos tu graduación, comprobamos cómo trabajan los dos ojos juntos y te explicamos los resultados con calma.",
      items: [
        "Graduación de la vista",
        "Revisión optométrica",
        "Examen visual",
        "Evaluación de la visión binocular",
        "Evaluación de la fatiga visual digital",
        "Asesoramiento en salud visual",
      ],
    },
    {
      slug: "gafas-y-lentes",
      title: "Gafas y lentes",
      intro:
        "Gafas pensadas para tu vista y para tu día a día: graduadas, progresivas, para pantallas o de sol. Te ayudamos a elegir montura y lentes según tu graduación, lo que haces cada día y tu estilo.",
      items: [
        "Gafas graduadas personalizadas",
        "Gafas progresivas de última generación",
        "Lentes ocupacionales",
        "Lentes para pantallas y trabajo digital",
        "Gafas de sol graduadas",
        "Asesoramiento personalizado en monturas y lentes premium",
        "Asesoramiento estético",
      ],
    },
    {
      slug: "lentes-de-contacto",
      title: "Lentes de contacto",
      intro:
        "Adaptamos las lentes de contacto a tus ojos y a tu rutina, también multifocales, tóricas o para control de miopía. Antes estudiamos cómo las toleras.",
      items: [
        "Adaptación de lentes de contacto",
        "Lentillas multifocales",
        "Lentillas tóricas",
        "Lentillas para control de miopía",
        "Estudio de tolerancia a lentes de contacto",
      ],
    },
    {
      slug: "terapia-visual-infancia",
      title: "Terapia visual e infancia",
      intro:
        "La vista influye en cómo aprenden y juegan los niños. Revisamos su visión, seguimos su evolución, trabajamos el control de la miopía y preparamos terapia visual personalizada cuando hace falta.",
      items: [
        "Terapia visual personalizada",
        "Examen visual infantil",
        "Control de miopía infantil",
        "Evaluación de dificultades visuales en el aprendizaje",
        "Seguimiento de la evolución visual infantil",
      ],
    },
    {
      slug: "taller",
      title: "Taller",
      intro:
        "Montamos tus lentes, reparamos y ajustamos tus gafas y cambiamos los cristales graduados para que sigan como el primer día.",
      items: [
        "Montaje de lentes oftálmicas",
        "Reparación de gafas",
        "Ajuste y mantenimiento de monturas",
        "Personalización de gafas",
        "Sustitución de lentes graduadas",
      ],
    },
  ],
  /** Motivos de cita: los grupos de servicios más una opción abierta. El taller, en las tiendas que lo admiten. */
  bookingReasons: [
    "Examen visual y salud visual",
    "Gafas y lentes",
    "Lentes de contacto",
    "Terapia visual e infancia",
    "Taller: reparación y ajustes",
    "Otro motivo",
  ],
  booking: {
    /** Confirmado por Jorge: se puede reservar hasta 15 días por adelantado. */
    daysAhead: 15,
    /** Provisional, por confirmar: antelación mínima para reservar. */
    minNoticeMinutes: 120,
    /** Confirmado por Jorge: citas de 30 minutos (modo demo; en Supabase va en opening_hours). */
    slotMinutes: 30,
  },
  brands: [
    "Porsche Design",
    "Lindberg",
    "Tiwi",
    "Etnia Barcelona",
    "Ray-Ban",
    "Tom Ford",
    "Bottega Veneta",
    "Valentino",
    "Oakley",
    "Tous",
    "Carolina Herrera",
    "Police",
    "Boss",
    "Carrera",
    "Emporio Armani",
    "Hugo",
    "Michael Kors",
    "Marc Jacobs",
    "Vogue",
    "Ana Locking",
  ],
  email: {
    from: tbc("Remitente de emails"),
    notifyTo: tbc("Email de avisos de cita"),
  },
  nav: [
    { id: "marcas", label: "Marcas" },
    { id: "tienda", label: "Tienda", href: "/tienda" },
    { id: "novedades", label: "Novedades", href: "/novedades" },
    { id: "servicios", label: "Servicios" },
    { id: "reservar", label: "Reservar cita" },
    { id: "visitanos", label: "Visítanos" },
  ] satisfies NavItem[],
  /** Enlaces del pie a las páginas de contenido. */
  footerLinks: [
    { href: "/tienda", label: "Tienda" },
    { href: "/novedades", label: "Novedades" },
    { href: "/consejos", label: "Consejos" },
    { href: "/test-fatiga-visual", label: "Test de fatiga visual" },
  ],
  legalPages: [
    { href: "/aviso-legal", label: "Aviso legal" },
    { href: "/condiciones-de-compra", label: "Condiciones de compra" },
    { href: "/devoluciones", label: "Devoluciones" },
    { href: "/privacidad", label: "Privacidad" },
    { href: "/cookies", label: "Cookies" },
  ],
};

export type Site = typeof site;
export type ServiceGroup = Site["services"][number];

export const serviceBySlug = (slug: string) => site.services.find((g) => g.slug === slug);

const WORKSHOP_REASON_PREFIX = "Taller";

/** Motivos que esa tienda puede reservar. El de taller, solo si la tienda lo admite. */
export function reasonsForStore(store: Store): readonly string[] {
  return site.bookingReasons.filter((reason) => store.hasWorkshop || !reason.startsWith(WORKSHOP_REASON_PREFIX));
}

export function isWorkshopReason(reason: string): boolean {
  return reason.startsWith(WORKSHOP_REASON_PREFIX);
}
