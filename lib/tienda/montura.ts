export const MONTURA_BOOKING_HREF = "/#reservar";
export const MONTURA_BOOKING_LABEL = "Pedir cita para graduarla";
export const MONTURA_ADD_TO_CART_LABEL = "Añadir al carrito";
export const MONTURA_PRICE_NOTE =
  "El PVP corresponde a la montura sola. Se puede graduar en nuestras ópticas de Puerto de la Cruz y Arona.";
export const PVP_TAX_NOTE = "PVP. 0 % IGIC/IVA, régimen minorista Canarias.";

export function isMontura(product: { category: string | null }): boolean {
  return product.category === "montura";
}

export function monturaProductActions(product: { category: string | null }): {
  addToCart: boolean;
  bookingHref: string | null;
  bookingLabel: string | null;
  priceNote: string | null;
} {
  if (!isMontura(product)) {
    return { addToCart: true, bookingHref: null, bookingLabel: null, priceNote: null };
  }
  return {
    addToCart: true,
    bookingHref: MONTURA_BOOKING_HREF,
    bookingLabel: MONTURA_BOOKING_LABEL,
    priceNote: MONTURA_PRICE_NOTE,
  };
}
