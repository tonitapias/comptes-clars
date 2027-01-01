import { UserPlus } from 'lucide-react';
import { MissingParticipant } from '../../utils/expenseParticipants';
import { useHapticFeedback } from '../../hooks/useHapticFeedback';
import { focusRing } from '../styles';

interface MissingParticipantsNoticeProps {
  missing: MissingParticipant[];
  onReview: (userId: string) => void;
}

export default function MissingParticipantsNotice({ missing, onReview }: MissingParticipantsNoticeProps) {
  const { trigger } = useHapticFeedback();
  if (missing.length === 0) return null;

  return (
    <section
      aria-label="Participants que falten a algunes despeses"
      className="mb-2 py-2 pl-4 pr-2 rounded-[1.25rem] bg-amber-100 text-amber-950 dark:bg-amber-500/20 dark:text-amber-200"
    >
      <ul className="space-y-2">
        {missing.map(({ user, expenses }) => (
          <li key={user.id} className="flex items-center justify-between gap-3">
            <p className="min-w-0 break-words leading-snug">
              <strong className="font-bold">{user.name}</strong>{' '}
              no surt a {expenses.length === 1 ? '1 despesa' : `${expenses.length} despeses`}
            </p>
            <button type="button" onClick={() => { trigger('light'); onReview(user.id); }} aria-label={`Afegir ${user.name} a les despeses`}
              className={`shrink-0 h-11 px-4 flex items-center gap-2 rounded-[0.875rem] bg-amber-500 hover:bg-amber-400 text-cacau-dark text-sm font-bold transition-colors ${focusRing}`}>
              <UserPlus size={17} strokeWidth={2.25} aria-hidden="true" />
              Afegir
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
