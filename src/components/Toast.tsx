import { useCallback, useEffect, useState, ReactNode } from 'react'; // CORRECCIÓ 1: Eliminem 'React', importem 'ReactNode' per al tipat
import { CheckCircle2, AlertCircle, X, Info, AlertTriangle } from 'lucide-react'; // [RISC ZERO]: Importem AlertTriangle

export type ToastType = 'success' | 'error' | 'info' | 'warning'; // [RISC ZERO]: Afegim la nova variant 'warning'

interface ToastProps {
  message: string;
  type: ToastType;
  onClose: () => void;
  duration?: number;
}

export default function Toast({ message, type, onClose, duration = 3000 }: ToastProps) {
  useEffect(() => {
    // [RISC ZERO]: Permetem toats persistents passant Infinity (ideal per l'estat isOffline)
    if (duration === Infinity) return;
    
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [duration, onClose]);

  // El fons és el contrari del de la pàgina: fosc en mode clar i clar en mode fosc.
  const icons: Record<ToastType, ReactNode> = {
    success: <CheckCircle2 size={22} className="text-emerald-400 dark:text-emerald-700" />,
    error: <AlertCircle size={22} className="text-rose-300 dark:text-rose-700" />,
    info: <Info size={22} className="text-indigo-300 dark:text-indigo-600" />,
    warning: <AlertTriangle size={22} className="text-amber-300 dark:text-amber-700" /> // [RISC ZERO]: Icona per la nova variant
  };

  return (
    // Sota la capçalera: a dalt de tot en taparia els botons, i a baix el de desar i el d'afegir despesa.
    // Els tocs el travessen, menys la creu.
    <div role={type === 'error' ? 'alert' : 'status'} className="pointer-events-none fixed top-[4.25rem] left-1/2 -translate-x-1/2 flex items-center gap-3 pl-5 pr-2 py-2 rounded-[1.75rem] bg-cacau text-clar dark:bg-clar dark:text-cacau ring-4 ring-clar dark:ring-cacau-dark z-[100] animate-toast-in w-max min-w-[min(300px,90vw)] max-w-[90vw]">
      <div className="shrink-0">{icons[type]}</div>
      <p className="flex-1 font-bold leading-snug">{message}</p>
      <button type="button" onClick={onClose} aria-label="Tancar l'avís" className="pointer-events-auto w-11 h-11 shrink-0 flex items-center justify-center rounded-full hover:bg-clar/15 dark:hover:bg-cacau/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-current">
        <X size={18} strokeWidth={2.25} />
      </button>
    </div>
  );
}

// 2. El Hook que faltava (per fer servir "const { toast, showToast } = useToast()")
export function useToast() {
  // [RISC ZERO]: Afegim "duration" a l'estat per poder customitzar-ho a cada crida
  const [toastConfig, setToastConfig] = useState<{ message: string; type: ToastType; duration?: number } | null>(null);

  // useCallback amb referència estable: així els components que la posen a un
  // array de dependències de useEffect no acaben re-executant l'efecte a cada render.
  const showToast = useCallback((message: string, type: ToastType = 'info', duration?: number) => {
    setToastConfig({ message, type, duration });
  }, []);

  const closeToast = useCallback(() => {
    setToastConfig(null);
  }, []);

  const toast = toastConfig ? (
    <Toast
      message={toastConfig.message}
      type={toastConfig.type}
      onClose={closeToast}
      duration={toastConfig.duration} // [RISC ZERO]: Passem el duration, o fallback a per defecte si és undefined
    />
  ) : null;

  // [RISC ZERO]: Retornem closeToast també, per si una vista necessita netejar l'avís de xarxa en detectar que ja hi ha internet
  return { toast, showToast, closeToast };
}