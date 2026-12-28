import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import Modal from '../Modal';
import Button from '../Button';
import Avatar from '../Avatar';
import { TripUser } from '../../types';
import { formatHeadcount, getHeadcount } from '../../utils/participants';

const NEW_PERSON = 'nou';

interface JoinIdentityModalProps {
  tripName: string;
  guests: TripUser[];
  onClose: () => void;
  onChoose: (guestId: string | null) => Promise<void>;
}

/** "Qui ets?": evita que algú que ja estava apuntat com a convidat surti duplicat. */
export default function JoinIdentityModal({ tripName, guests, onClose, onChoose }: JoinIdentityModalProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedGuest = guests.find(g => g.id === selected);
  // La fitxa triada pot haver desaparegut de la llista: aleshores cal tornar a triar.
  const hasChosen = selected === NEW_PERSON || !!selectedGuest;
  const options = [
    ...guests.map(g => ({ id: g.id, title: g.name, detail: formatHeadcount(getHeadcount(g)) })),
    { id: NEW_PERSON, title: 'No hi soc', detail: 'Entraré com a participant nou' }
  ];

  const handleConfirm = async () => {
    setIsSubmitting(true);
    await onChoose(selectedGuest ? selectedGuest.id : null);
    setIsSubmitting(false);
  };

  return (
    <Modal isOpen onClose={onClose} title="Qui ets?">
      <div className="space-y-5">
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          A <strong>{tripName}</strong> ja hi ha gent apuntada sense compte. Si ets un d'ells, tria el teu nom i et quedaràs les seves despeses.
        </p>

        <div role="radiogroup" aria-label="Qui ets?" className="space-y-2">
          {options.map(option => {
            const isSelected = selected === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={isSubmitting}
                onClick={() => setSelected(option.id)}
                className={`w-full flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition-all ${isSelected ? 'border-indigo-600 bg-indigo-50 dark:border-indigo-500 dark:bg-indigo-900/20' : 'border-slate-200 dark:border-slate-700'}`}
              >
                {option.id === NEW_PERSON
                  ? <span className="w-10 h-10 shrink-0 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center"><UserPlus size={18} /></span>
                  : <Avatar name={option.title} size="md" />}
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-slate-800 dark:text-slate-100 break-words">{option.title}</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">{option.detail}</span>
                </span>
              </button>
            );
          })}
        </div>

        <Button type="button" fullWidth disabled={!hasChosen} loading={isSubmitting} onClick={handleConfirm} className="h-14 rounded-2xl text-base font-black">
          {selectedGuest ? `Entrar com a ${selectedGuest.name}` : 'Entrar al grup'}
        </Button>
      </div>
    </Modal>
  );
}
