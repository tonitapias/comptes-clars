import { useEffect, useState } from 'react';
import { CloudUpload } from 'lucide-react';
import { LITERALS } from '../../constants/literals';

// Amb connexió, desar triga unes dècimes de segon: sense aquest marge la marca
// faria pampallugues a cada despesa nova.
const SHOW_AFTER_MS = 1500;

/** Marca el que només és en aquest dispositiu perquè el servidor encara no ho ha confirmat. */
export default function PendingBadge() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), SHOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!isVisible) return null;

  return (
    // Alineada amb el títol: 44 px d'icona + 12 px de separació
    <span className="relative z-10 mt-1.5 ml-14 inline-flex items-center gap-1 px-2 py-0.5 rounded-md whitespace-nowrap bg-amber-100 dark:bg-amber-900/30 text-[11px] font-bold text-amber-800 dark:text-amber-300">
      <CloudUpload size={12} strokeWidth={2.5} aria-hidden="true" />
      {LITERALS.COMMON.PENDING_SYNC}
    </span>
  );
}
