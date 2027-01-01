// src/components/landing/Brand.tsx
/** Logotip i nom de la capçalera. En pantalles molt estretes, només el logotip. */
export default function Brand() {
  return (
    <span className="flex items-center gap-2 font-display font-semibold text-sm tracking-tight">
      <img src="/logo.svg" alt="" width={32} height={32} />
      <span className="max-[374px]:sr-only">Comptes Clars</span>
    </span>
  );
}
