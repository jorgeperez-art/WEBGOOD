/** Etiqueta de promoción sobre la foto. Es lo único que se enseña del precio. */
export function PromoBadge({ label, className = "" }: { label: string; className?: string }) {
  return (
    <span
      className={`absolute left-3 top-3 rounded-full bg-cobre px-3 py-1 text-[0.75rem] font-medium uppercase tracking-[0.12em] text-papel shadow-sm ${className}`}
    >
      {label}
    </span>
  );
}
