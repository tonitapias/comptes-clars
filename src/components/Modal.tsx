import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { iconButton } from './styles';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export default function Modal({ isOpen, onClose, title, children }: ModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);

  // Tanquem amb ESC i bloquegem scroll del body
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  // El focus, només en obrir-se: si depengués d'`onClose`, qualsevol canvi del grup o avís
  // trauria el cursor del camp on s'està escrivint.
  useEffect(() => {
    if (isOpen) modalRef.current?.focus();
  }, [isOpen]);

  // Tanquem si fem click fora (al backdrop)
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  if (!isOpen) return null;

  return createPortal(
    /* FIX A11Y: Eliminat aria-hidden="true" d'aquest contenidor.
       El backdrop visual es manté, però ja no amaguem el contingut 
       als lectors de pantalla mentre té el focus.
    */
    <div 
      className="fixed inset-0 z-modal flex items-end md:items-center justify-center p-3 sm:p-4 bg-cacau-dark/70 animate-fade-in"
      onClick={handleBackdropClick}
    >
      <div 
        className="bg-surface-elevated text-content-body rounded-[1.75rem] w-full max-w-lg overflow-hidden animate-slide-up max-h-[90vh] flex flex-col outline-none [--radi-boto:1.0625rem]"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? "modal-title" : undefined}
        tabIndex={-1}
        ref={modalRef}
      >
        {title && (
           <div className="flex justify-between items-center gap-3 pl-5 pr-3 py-3 shrink-0">
              <h2 id="modal-title" className="font-display font-semibold text-lg leading-snug tracking-tight [overflow-wrap:anywhere]">{title}</h2>
              <button 
                type="button"
                onClick={onClose} 
                className={iconButton}
                aria-label="Tancar"
              >
                <X size={22} strokeWidth={2.25} />
              </button>
           </div>
        )}
        
        <div className={`px-5 pb-5 overflow-y-auto custom-scrollbar ${title ? 'pt-3' : 'pt-5'}`}>
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}