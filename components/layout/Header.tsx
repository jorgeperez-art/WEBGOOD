"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { site } from "@/content/site";
import { Logo } from "@/components/ui/Logo";
import { CartButton } from "@/components/tienda/CartButton";
import { useActiveSection } from "@/lib/use-active-section";

const ids = site.nav.filter((item) => !item.href).map((item) => item.id);

// "El optotipo": cada enlace un punto más pequeño, como las líneas de una carta de agudeza visual.
const sizes = [
  "text-[0.875rem]",
  "text-[0.84375rem]",
  "text-[0.8125rem]",
  "text-[0.78125rem]",
  "text-[0.75rem]",
  "text-[0.6875rem]",
];

export function Header() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const isStore = pathname.startsWith("/tienda");
  const active = useActiveSection(ids);

  return (
    <header className="sticky top-0 z-40 h-[var(--header-h)] border-b border-linea bg-niebla/90 backdrop-blur-md">
      <div
        className={`mx-auto flex h-full items-center justify-between px-5 md:px-8 ${
          isStore ? "max-w-[90rem] xl:px-10" : "max-w-7xl"
        }`}
      >
        <Link href="/" aria-label="goodview, Centro óptico: inicio" className="text-cobre">
          <Logo title="" className="h-8 w-auto md:h-9" />
        </Link>
        <div className="md:hidden">
          <CartButton />
        </div>

        <nav aria-label="Principal" className="hidden items-center gap-8 md:flex">
          <ul className="flex items-baseline gap-8">
            {site.nav.map((item, i) => {
              const current = item.href ? pathname.startsWith(item.href) : isHome && active === item.id;
              return (
                <li key={item.id}>
                  <Link
                    href={item.href ?? `/#${item.id}`}
                    aria-current={current ? (item.href ? "page" : "location") : undefined}
                    className={`${sizes[i]} relative pb-1 font-medium uppercase tracking-[0.18em] text-tinta transition-colors duration-300 hover:text-cobre after:absolute after:inset-x-0 after:-bottom-px after:h-px after:origin-left after:bg-cobre after:transition-transform after:duration-500 after:ease-suave ${
                      current ? "after:scale-x-100" : "after:scale-x-0"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <CartButton />
        </nav>
      </div>
    </header>
  );
}
