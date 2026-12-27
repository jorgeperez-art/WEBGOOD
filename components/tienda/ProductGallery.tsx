"use client";

import Image from "next/image";
import { useState } from "react";

export function ProductGallery({ images, title }: { images: string[]; title: string }) {
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0];
  if (!current) {
    return (
      <div className="mx-auto flex aspect-[4/3] max-h-[420px] w-full max-w-[560px] items-center justify-center rounded-foto bg-white text-acero">
        Sin foto
      </div>
    );
  }
  return (
    <div>
      <div className="relative mx-auto aspect-[4/3] max-h-[420px] w-full max-w-[560px] overflow-hidden rounded-foto bg-white">
        <div className="absolute inset-0 p-5 sm:p-8">
          <div className="relative h-full w-full">
            <Image
              src={current}
              alt={title}
              fill
              priority
              sizes="(min-width: 1024px) 560px, 100vw"
              className="object-contain"
            />
          </div>
        </div>
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex justify-center gap-2 sm:mt-4 sm:gap-3 lg:justify-start">
          {images.map((src, index) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => setActive(index)}
                aria-label={`Ver ángulo ${index + 1}`}
                aria-pressed={index === active}
                className={`relative aspect-[4/3] w-[4.75rem] overflow-hidden rounded-foto-sm border bg-white sm:w-24 ${
                  index === active ? "border-cobre" : "border-linea"
                }`}
              >
                <Image src={src} alt="" fill sizes="96px" className="object-contain p-1.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
