"use client";

import { CANARIAS_SHIPPING_ONLY, isCanariasPostalCode } from "@/lib/tienda/checkout-rules";
import { formatEuros } from "@/lib/tienda/money";
import type { Fulfillment } from "@/lib/tienda/types";

const OPTIONS: { id: Fulfillment; label: string; hint: string }[] = [
  { id: "pickup_puerto", label: "Recogida en Puerto de la Cruz", hint: "Calle Blanco, 1 · Gratis" },
  { id: "pickup_arona", label: "Recogida en Arona", hint: "Av. Antonio Domínguez, 20 · Gratis" },
  { id: "shipping_canarias", label: "Envío a domicilio", hint: "Solo Canarias · Tarifa configurable" },
];

export function FulfillmentFields({
  fulfillment,
  available,
  postalCode,
  shippingCents,
  onFulfillment,
  onPostalCode,
}: {
  fulfillment: Fulfillment;
  available: readonly Fulfillment[];
  postalCode: string;
  shippingCents: number;
  onFulfillment: (value: Fulfillment) => void;
  onPostalCode: (value: string) => void;
}) {
  const postalInvalid = fulfillment === "shipping_canarias" && postalCode.trim() !== "" && !isCanariasPostalCode(postalCode);
  const options = OPTIONS.filter((option) => available.includes(option.id));

  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">Forma de entrega</legend>
      {options.map((option) => (
        <label key={option.id} className="flex cursor-pointer gap-3 text-sm">
          <input
            type="radio"
            name="fulfillment"
            checked={fulfillment === option.id}
            onChange={() => onFulfillment(option.id)}
          />
          <span>
            <span className="block">{option.label}</span>
            <span className="text-acero">
              {option.id === "shipping_canarias" ? (shippingCents === 0 ? "Gratis · Solo Canarias" : `${formatEuros(shippingCents)} · Solo Canarias`) : option.hint}
            </span>
          </span>
        </label>
      ))}
      {fulfillment === "shipping_canarias" && (
        <div className="pt-1">
          <label htmlFor="cp-canarias" className="block text-sm">
            Código postal de Canarias
          </label>
          <input
            id="cp-canarias"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={5}
            value={postalCode}
            onChange={(event) => onPostalCode(event.target.value.replace(/\D/g, "").slice(0, 5))}
            className={`mt-2 w-full rounded-full border bg-papel px-4 py-2 text-sm ${postalInvalid ? "border-cobre" : "border-linea"}`}
            placeholder="35xxx o 38xxx"
          />
          {postalInvalid && <p className="mt-2 text-sm text-cobre">{CANARIAS_SHIPPING_ONLY}</p>}
        </div>
      )}
    </fieldset>
  );
}

export function shippingReady(fulfillment: Fulfillment, postalCode: string): boolean {
  return fulfillment !== "shipping_canarias" || isCanariasPostalCode(postalCode);
}
