import { Button } from "@/components/ui/Button";
import { formatEuros } from "@/lib/tienda/money";
import type { OrderSummary } from "@/lib/tienda/order-status";
import { PurchaseTracker } from "./PurchaseTracker";

const COPY = {
  paid: {
    title: "Pedido confirmado",
    body: "Gracias. Te escribiremos para preparar la recogida o el envío. El precio cobrado es el precio final.",
  },
  pending: {
    title: "Confirmando pago",
    body: "Estamos esperando la confirmación del pago. No cierres esta página si acabas de pagar.",
  },
  paid_stock_issue: {
    title: "Pedido recibido, estamos revisando disponibilidad",
    body: "Hemos recibido el pago y estamos comprobando el stock o la dirección de envío. Te escribiremos enseguida.",
  },
  invalid: {
    title: "No hemos podido confirmar este pedido",
    body: "Este enlace no corresponde a un pago válido. Si acabas de pagar, revisa el correo de Stripe o escríbenos.",
  },
} as const;

export function OrderConfirmation({ summary }: { summary: OrderSummary }) {
  const copy = COPY[summary.status];
  return (
    <div className="mx-auto max-w-xl px-5 py-24 text-center md:px-8">
      {summary.status === "paid" && summary.sessionId && <PurchaseTracker sessionId={summary.sessionId} />}
      <h1 className="text-4xl font-extralight tracking-tight">{copy.title}</h1>
      <p className="mt-6 text-acero">{copy.body}</p>
      {summary.status === "paid" && summary.items.length > 0 && (
        <ul className="mt-8 space-y-2 text-left text-sm">
          {summary.items.map((item) => (
            <li key={`${item.title}-${item.quantity}`} className="flex justify-between gap-4 border-b border-linea py-2">
              <span>
                {item.title} × {item.quantity}
              </span>
              <span>{formatEuros(item.unitPriceCents * item.quantity)}</span>
            </li>
          ))}
          {summary.discountAmount > 0 && (
            <li className="flex justify-between pt-2 text-cobre">
              <span>Descuento{summary.couponCode ? ` (${summary.couponCode})` : ""}</span>
              <span>−{formatEuros(Math.round(summary.discountAmount * 100))}</span>
            </li>
          )}
          <li className="flex justify-between pt-2 font-medium">
            <span>Total final</span>
            <span>{formatEuros(summary.totalCents)}</span>
          </li>
        </ul>
      )}
      <Button href="/tienda" className="mt-10">
        Seguir mirando
      </Button>
    </div>
  );
}
