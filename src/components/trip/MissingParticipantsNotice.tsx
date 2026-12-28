import { UserPlus } from 'lucide-react';
import { MissingParticipant } from '../../utils/expenseParticipants';
import { useHapticFeedback } from '../../hooks/useHapticFeedback';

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
      className="mb-4 rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-900/10 p-4"
    >
      <h3 className="text-sm font-bold text-amber-800 dark:text-amber-300">
        Falta gent a algunes despeses
      </h3>
      <ul className="mt-2 divide-y divide-amber-200/60 dark:divide-amber-900/40">
        {missing.map(({ user, expenses }) => (
          <li key={user.id} className="flex items-center justify-between gap-3 py-2">
            <p className="min-w-0 text-xs text-amber-800/80 dark:text-amber-200/70 break-words">
              <strong className="font-bold text-amber-900 dark:text-amber-200">{user.name}</strong>{' '}
              no surt a {expenses.length === 1 ? '1 despesa' : `${expenses.length} despeses`}
            </p>
            <button
              type="button"
              onClick={() => { trigger('light'); onReview(user.id); }}
              aria-label={`Afegir ${user.name} a les despeses`}
              className="shrink-0 h-10 px-4 flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-amber-950 text-xs font-black active:scale-95 transition-all"
            >
              <UserPlus size={14} strokeWidth={3} /> Afegir
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
