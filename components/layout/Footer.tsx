"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { addressLine, site, stores } from "@/content/site";
import { Logo } from "@/components/ui/Logo";
import { Tbc } from "@/components/ui/Tbc";
import { CookieSettingsLink } from "@/components/analytics/CookieBanner";

export function Footer() {
  const isStore = usePathname().startsWith("/tienda");
  return (
    <footer className="border-t border-linea bg-papel">
      <div
        className={`mx-auto grid gap-10 px-5 py-14 md:grid-cols-[1fr_auto] md:items-end md:px-8 ${
          isStore ? "max-w-[90rem] xl:px-10" : "max-w-7xl"
        }`}
      >
        <div className="space-y-5">
          <Logo className="h-10 w-auto text-cobre" />
          <p className="text-sm text-acero">
            {site.legal.name} · CIF <Tbc value={site.legal.cif} />
          </p>
          <ul className="space-y-3">
            {stores.map((store) => (
              <li key={store.id}>
                <Link href="/#visitanos" className="text-xs uppercase tracking-[0.14em] hover:text-cobre">
                  {store.name}
                </Link>
                <p className="mt-1 text-sm text-acero">
                  <Tbc value={addressLine(store)} />
                </p>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-4 md:text-right">
          <nav aria-label="Contenido">
            <ul className="flex flex-wrap gap-x-7 gap-y-2 text-xs uppercase tracking-[0.14em] md:justify-end">
              {site.footerLinks.map((page) => (
                <li key={page.href}>
                  <Link href={page.href} className="hover:text-cobre">
                    {page.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Legal">
            <ul className="flex flex-wrap gap-x-7 gap-y-2 text-xs uppercase tracking-[0.14em] text-acero md:justify-end">
              {site.legalPages.map((page) => (
                <li key={page.href}>
                  <Link href={page.href} className="hover:text-cobre">
                    {page.label}
                  </Link>
                </li>
              ))}
              <li>
                <CookieSettingsLink />
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
