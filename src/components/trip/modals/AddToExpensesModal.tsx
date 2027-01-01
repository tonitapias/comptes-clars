import { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import Modal from '../../Modal';
import Button from '../../Button';
import { Currency, TripUser, toCents, unbrand } from '../../../types';
import { MissingParticipant, addParticipant, describeSplit, getExpenseShare } from '../../../utils/expenseParticipants';
import { formatHeadcount, getHeadcount } from '../../../utils/participants';
import { formatCurrency } from '../../../utils/formatters';
import { useHapticFeedback } from '../../../hooks/useHapticFeedback';
import { focusInside } from '../../styles';

interface AddToExpensesModalProps {
  isOpen: boolean;
  onClose: () => void;
  missing: MissingParticipant | undefined;
  users: TripUser[];
  currency: Currency;
  onConfirm: (userId: string, includeIds: string[], excludeIds: string[]) => Promise<boolean>;
}

export default function AddToExpensesModal({ isOpen, onClose, missing, users, currency, onConfirm }: AddToExpensesModalProps) {
  const { trigger } = useHapticFeedback();
  const [excludedIds, setExcludedIds] = useState<ReadonlySet<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Com quedaria cada despesa, calculat amb el mateix motor que els balanços.
  const previews = useMemo(() => {
    if (!missing) return [];
    return missing.expenses.map(expense => {
      const updated = { ...expense, ...addParticipant(expense, missing.user, users) };
      return {
        id: String(expense.id),
        title: expense.title,
        amount: expense.amount,
        split: describeSplit(updated, users),
        share: getExpenseShare(updated, missing.user.id, users)
      };
    });
  }, [missing, users]);

  if (!missing) return null;
  const { user } = missing;

  const included = previews.filter(p => !excludedIds.has(p.id));
  const totalShare = toCents(included.reduce((sum, p) => sum + unbrand(p.share), 0));

  const toggle = (id: string) => {
    trigger('light');
    setExcludedIds(prev => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };

  const handleConfirm = async () => {
    setIsSubmitting(true);
    const isSaved = await onConfirm(
      user.id,
      included.map(p => p.id),
      previews.filter(p => excludedIds.has(p.id)).map(p => p.id)
    );
    setIsSubmitting(false);
    if (isSaved) onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Afegir ${user.name}`}>
      <div className="space-y-5">
        <div className="space-y-2 leading-relaxed">
          <p>Tria a quines despeses participa. Els imports de tothom es recalcularan.</p>
          <p>
            Comptarà per <strong>{formatHeadcount(getHeadcount(user))}</strong>. Si no és correcte, canvia-ho abans a Grup.
          </p>
        </div>

        <ul className="space-y-2">
          {previews.map(preview => {
            const isIncluded = !excludedIds.has(preview.id);
            return (
              <li key={preview.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isIncluded}
                  disabled={isSubmitting}
                  onClick={() => toggle(preview.id)}
                  className={`w-full flex items-center gap-3 p-3 rounded-[1.25rem] text-left bg-clar/60 dark:bg-cacau-dark ${focusInside}`}
                >
                  <span className={`w-7 h-7 shrink-0 rounded-full border-2 border-cacau dark:border-clar flex items-center justify-center ${isIncluded ? 'bg-cacau text-clar dark:bg-clar dark:text-cacau' : 'text-transparent'}`}>
                    <Check size={14} strokeWidth={4} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-bold leading-snug break-words">{preview.title}</span>
                    <span className="block text-sm text-content-muted">
                      {formatCurrency(preview.amount, currency)}{isIncluded && ` · ${preview.split}`}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm text-content-muted">Li toca</span>
                    <span className="block font-bold tabular-nums">
                      {formatCurrency(isIncluded ? preview.share : toCents(0), currency)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {previews.length > 1 && (
          <p className="flex justify-between items-baseline px-3 font-bold">
            <span>En total</span>
            <span className="font-display font-semibold text-lg tracking-tight">{formatCurrency(totalShare, currency)}</span>
          </p>
        )}

        <Button type="button" fullWidth loading={isSubmitting} onClick={handleConfirm} className="h-14">
          {included.length === 0
            ? 'No afegir a cap'
            : `Afegir a ${included.length === 1 ? '1 despesa' : `${included.length} despeses`}`}
        </Button>
      </div>
    </Modal>
  );
}
