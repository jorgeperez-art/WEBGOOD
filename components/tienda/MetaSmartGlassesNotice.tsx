import { META_GLASSES_NOTICE, META_GLASSES_NOTICE_TITLE } from "@/lib/tienda/meta-glasses";

/** Aviso visible de la política de gafas inteligentes Meta. */
export function MetaSmartGlassesNotice({ className = "" }: { className?: string }) {
  return (
    <aside
      role="note"
      className={`rounded-foto-sm border-2 border-cobre bg-papel px-4 py-4 text-sm text-tinta ${className}`.trim()}
    >
      <p className="font-medium">{META_GLASSES_NOTICE_TITLE}</p>
      <p className="mt-2">{META_GLASSES_NOTICE}</p>
    </aside>
  );
}
