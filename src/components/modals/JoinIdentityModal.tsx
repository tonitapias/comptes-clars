import { useState } from 'react';
import { Check, UserPlus } from 'lucide-react';
import Modal from '../Modal';
import Button from '../Button';
import Avatar from '../Avatar';
import { TripUser } from '../../types';
import { formatHeadcount, getHeadcount } from '../../utils/participants';
import { focusInside } from '../styles';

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
        <p className="leading-relaxed">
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
                className={`w-full flex items-center gap-3 p-3 rounded-[1.25rem] border-2 text-left transition-colors bg-clar/60 dark:bg-cacau-dark ${focusInside} ${isSelected ? 'border-cacau dark:border-clar' : 'border-transparent hover:border-cacau/30 dark:hover:border-clar/30'}`}
              >
                {option.id === NEW_PERSON
                  ? <span className="w-10 h-10 shrink-0 rounded-full bg-white dark:bg-cacau flex items-center justify-center"><UserPlus size={18} strokeWidth={2.25} /></span>
                  : <Avatar name={option.title} size="md" />}
                <span className="flex-1 min-w-0">
                  <span className="block font-bold leading-snug break-words">{option.title}</span>
                  <span className="block text-sm text-content-muted">{option.detail}</span>
                </span>
                {isSelected && <Check size={20} strokeWidth={3} className="mr-1 shrink-0" />}
              </button>
            );
          })}
        </div>

        <Button type="button" fullWidth disabled={!hasChosen} loading={isSubmitting} onClick={handleConfirm} className="h-14">
          {selectedGuest ? `Entrar com a ${selectedGuest.name}` : 'Entrar al grup'}
        </Button>
      </div>
    </Modal>
  );
}
