import { useState, useEffect } from 'react';
import { LogOut, Trash2 } from 'lucide-react';
import Modal from '../../Modal';
import Button from '../../Button';
import { Currency } from '../../../types';
import { CURRENCIES } from '../../../utils/constants';
import { useTripMeta } from '../../../context/TripContext';
import { useHapticFeedback } from '../../../hooks/useHapticFeedback';
import { field, focusInside, optionOff, optionOn } from '../../styles';

interface TripSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  canChangeCurrency: boolean;
  onUpdate: (name: string, currency: Currency) => Promise<boolean>;
  onDelete: () => Promise<void>; 
  onLeave: () => Promise<void>;  
}

export default function TripSettingsModal({ 
  isOpen, onClose, canChangeCurrency, onUpdate, onDelete, onLeave
}: TripSettingsModalProps) {
  const { tripData, currentUser } = useTripMeta();
  const { trigger } = useHapticFeedback();
  
  const [name, setName] = useState('');
  const [selectedCurrencyCode, setSelectedCurrencyCode] = useState<string>('EUR');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

  useEffect(() => {
    if (isOpen && tripData) {
      setName(tripData.name);
      setSelectedCurrencyCode(tripData.currency.code);
      setShowDeleteConfirm(false);
      setShowLeaveConfirm(false);
    }
  }, [isOpen, tripData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    trigger('success');
    setIsSubmitting(true);
    try {
      const currency = CURRENCIES.find(c => c.code === selectedCurrencyCode) || CURRENCIES[0];
      const isUpdated = await onUpdate(name, currency);
      if (isUpdated) onClose();
    } catch (error) {
      console.error(error);
      trigger('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteClick = () => {
      trigger('medium');
      setShowDeleteConfirm(true);
  };

  const handleDeleteConfirm = async () => {
      trigger('heavy');
      setIsDeleting(true);
      try {
        await onDelete();
      } finally {
        setIsDeleting(false);
      }
  };

  if (!tripData) return null;

  const isOwner = Boolean(
      currentUser?.uid && 
      tripData?.ownerId && 
      currentUser.uid === tripData.ownerId
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Configuració">
      <form id="settings-form" onSubmit={handleSubmit} className="space-y-6">
        <label className="block">
          <span className="font-bold">Nom del viatge</span>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} className={`mt-2 ${field}`} placeholder="Ex: Costa Brava 2024" />
        </label>

        <div role="group" aria-labelledby="currency-label">
          <p id="currency-label" className="font-bold">Divisa principal</p>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {CURRENCIES.map((curr) => {
              const isSelected = selectedCurrencyCode === curr.code;
              return (
                <button
                  key={curr.code} type="button" disabled={!canChangeCurrency} aria-pressed={isSelected} aria-label={curr.name}
                  onClick={() => { trigger('selection'); setSelectedCurrencyCode(curr.code); }}
                  className={`h-[4.25rem] min-w-0 flex flex-col items-center justify-center rounded-[1.25rem] transition-colors disabled:cursor-not-allowed ${focusInside} ${isSelected ? optionOn : `bg-clar/60 dark:bg-cacau-dark ${optionOff} disabled:opacity-50`}`}
                >
                  <span className="font-display font-semibold text-xl leading-tight">{curr.symbol}</span>
                  <span className="text-xs font-bold">{curr.code}</span>
                </button>
              );
            })}
          </div>
          {!canChangeCurrency && <p className="mt-2 text-sm text-content-muted">No es pot canviar quan ja hi ha despeses.</p>}
        </div>

        <Button type="submit" fullWidth loading={isSubmitting} disabled={name.trim() === ''} className="h-14">Guardar configuració</Button>
      </form>

      <div className="mt-6 pt-4 border-t-2 border-cacau/10 dark:border-clar/10">
        {showLeaveConfirm ? (
          <div className="my-2 p-5 rounded-[1.5rem] border-2 border-cacau dark:border-clar animate-fade-in">
            <h3 className="font-display font-semibold text-lg tracking-tight">Sortir del viatge?</h3>
            <p className="mt-2 leading-relaxed">Deixaràs de tenir accés i <strong>no hi podràs tornar a entrar</strong> tret que el creador et torni a convidar.</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <Button type="button" variant="secondary" onClick={() => setShowLeaveConfirm(false)} className="h-12">Cancel·lar</Button>
              <Button type="button" variant="danger" onClick={() => { trigger('medium'); onLeave(); }} className="h-12">Confirmar</Button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => { trigger('selection'); setShowLeaveConfirm(true); }} className={`w-full h-14 px-3 flex items-center gap-3 rounded-2xl font-bold text-left hover:bg-cacau/10 dark:hover:bg-clar/10 transition-colors ${focusInside}`}>
            <LogOut size={20} strokeWidth={2.25} aria-hidden="true" /> Sortir del viatge
          </button>
        )}

        {isOwner && (
          showDeleteConfirm ? (
            <div className="my-2 p-5 rounded-[1.5rem] border-2 border-rose-700 dark:border-rose-300 animate-fade-in">
              <h3 className="font-display font-semibold text-lg tracking-tight">Eliminar el viatge?</h3>
              <p className="mt-2 leading-relaxed">S'esborraran <strong>totes les dades</strong> per a tothom i <strong>no es podran recuperar</strong>. Si les vols conservar, descarrega abans el PDF.</p>
              <div className="mt-5 grid grid-cols-2 gap-2">
                <Button type="button" variant="secondary" onClick={() => setShowDeleteConfirm(false)} className="h-12">Cancel·lar</Button>
                <Button type="button" variant="danger" onClick={handleDeleteConfirm} loading={isDeleting} className="h-12">Eliminar</Button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={handleDeleteClick} className={`w-full h-14 px-3 flex items-center gap-3 rounded-2xl font-bold text-left text-rose-700 dark:text-rose-300 hover:bg-rose-700/10 dark:hover:bg-rose-300/10 transition-colors ${focusInside}`}>
              <Trash2 size={20} strokeWidth={2.25} aria-hidden="true" /> Eliminar el viatge
            </button>
          )
        )}
      </div>
    </Modal>
  );
}