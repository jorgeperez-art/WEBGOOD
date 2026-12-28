"use client";

import Image from "next/image";
import { useState } from "react";

export function ProductGallery({ images, title }: { images: string[]; title: string }) {
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0];
  if (!current) {
    return (
      <div className="mx-auto flex aspect-[16/10] max-h-[420px] w-full max-w-[672px] items-center justify-center rounded-foto bg-white text-acero lg:mx-0">
        Sin foto
      </div>
    );
  }
  return (
    <div>
      <div className="relative mx-auto aspect-[16/10] max-h-[420px] w-full max-w-[672px] overflow-hidden rounded-foto bg-white lg:mx-0">
        <div className="absolute inset-0 p-8 sm:p-12">
          <div className="relative h-full w-full">
            <Image
              src={current}
              alt={title}
              fill
              priority
              sizes="(min-width: 1024px) 672px, 100vw"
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
                className={`relative aspect-[16/10] w-[5.25rem] overflow-hidden rounded-foto-sm border bg-white sm:w-28 ${
                  index === active ? "border-cobre" : "border-linea"
                }`}
              >
                <Image src={src} alt="" fill sizes="112px" className="object-contain p-2" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
