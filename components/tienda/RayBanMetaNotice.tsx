import { RAYBAN_META_NOTICE, RAYBAN_META_NOTICE_TITLE } from "@/lib/tienda/rayban-meta";

/** Aviso visible de la política de Ray-Ban Meta. */
export function RayBanMetaNotice({ className = "" }: { className?: string }) {
  return (
    <aside
      role="note"
      className={`rounded-foto-sm border-2 border-cobre bg-papel px-4 py-4 text-sm text-tinta ${className}`.trim()}
    >
      <p className="font-medium">{RAYBAN_META_NOTICE_TITLE}</p>
      <p className="mt-2">{RAYBAN_META_NOTICE}</p>
    </aside>
  );
}
