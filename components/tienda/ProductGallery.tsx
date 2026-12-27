"use client";

import Image from "next/image";
import { useState } from "react";

export function ProductGallery({ images, title }: { images: string[]; title: string }) {
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0];
  if (!current) {
    return <div className="flex aspect-[4/5] items-center justify-center rounded-foto bg-papel text-acero">Sin foto</div>;
  }
  return (
    <div>
      <div className="relative aspect-[4/5] overflow-hidden rounded-foto bg-papel">
        <Image src={current} alt={title} fill priority sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
      </div>
      {images.length > 1 && (
        <ul className="mt-4 flex gap-3">
          {images.map((src, index) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => setActive(index)}
                aria-label={`Ver ángulo ${index + 1}`}
                aria-pressed={index === active}
                className={`relative h-20 w-16 overflow-hidden rounded-foto-sm border ${
                  index === active ? "border-cobre" : "border-linea"
                }`}
              >
                <Image src={src} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
