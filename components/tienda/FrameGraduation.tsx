import { Button } from "@/components/ui/Button";
import { FRAME_PRICE_NOTE, frameGraduationHref } from "@/lib/tienda/frame";
import type { StoreProduct } from "@/lib/tienda/types";

export function FramePriceNote() {
  return <p className="mt-2 max-w-prose text-sm text-acero">{FRAME_PRICE_NOTE}</p>;
}

export function FrameGraduationButton({ product }: { product: StoreProduct }) {
  return (
    <Button href={frameGraduationHref(product)} variant="line" className="w-full">
      Pedir cita para graduarla
    </Button>
  );
}
