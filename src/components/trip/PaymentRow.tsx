// src/components/trip/PaymentRow.tsx
import Avatar from '../Avatar';
import { TripUser, Currency, MoneyCents } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { muted } from '../styles';

interface PaymentRowProps {
  amount: MoneyCents;
  currency: Currency;
  /** Sense persona (encara per triar) surt un interrogant. */
  fromUser?: TripUser;
  toUser?: TripUser;
  showNames?: boolean;
}

const Person = ({ user, ring }: { user?: TripUser; ring: string }) => (
  <span className={`justify-self-center p-[3px] rounded-full border-[2.5px] ${user ? ring : 'border-dashed border-cacau/50 dark:border-clar/50'}`}>
    {user
      ? <Avatar name={user.name} photoUrl={user.photoUrl} size="lg" className="[&>span]:text-lg" />
      : <span className={`w-12 h-12 flex items-center justify-center text-xl font-bold ${muted}`}>?</span>}
  </span>
);

/** Qui paga, quant i a qui: les cares i, al mig, la fletxa de l'exemple de la portada. */
export default function PaymentRow({ amount, currency, fromUser, toUser, showNames = true }: PaymentRowProps) {
  const text = formatCurrency(amount, currency);
  // El nom pot sobresortir una mica de la cara perquè hi càpiga sencer.
  const name = 'w-[5.25rem] justify-self-center text-center font-bold leading-tight line-clamp-2 [overflow-wrap:anywhere]';
  const size = text.length <= 8 ? 'text-base min-[375px]:text-lg sm:text-2xl' : text.length <= 10 ? 'text-xs min-[350px]:text-sm min-[400px]:text-base sm:text-2xl' : 'text-[0.6875rem] min-[375px]:text-xs sm:text-xl';

  return (
    <div>
      {showNames && <p className="sr-only">{fromUser?.name} paga {text} a {toUser?.name}</p>}
      <div aria-hidden="true" className="max-w-lg mx-auto grid grid-cols-[3.75rem_minmax(0,1fr)_3.75rem] min-[350px]:grid-cols-[4.5rem_minmax(0,1fr)_4.5rem] sm:grid-cols-[5.25rem_minmax(0,1fr)_5.25rem] items-center gap-x-1.5 gap-y-1.5">
        <Person user={fromUser} ring="border-rose-500" />
        <span className="flex h-14 text-indigo-400">
          <span className="flex-1 min-w-0 flex items-center justify-center pl-2.5 rounded-l-xl bg-current">
            <span className={`font-display font-extrabold tracking-[-0.05em] whitespace-nowrap text-cacau-dark ${size}`}>{text}</span>
          </span>
          <svg viewBox="0 0 24 56" preserveAspectRatio="none" className="h-full w-5 shrink-0 overflow-visible">
            <path d="M-2 0H0L23 26Q24.5 28 23 30L0 56H-2Z" fill="currentColor" />
          </svg>
        </span>
        <Person user={toUser} ring="border-emerald-600 dark:border-emerald-400" />
        {showNames && <>
          <span className={name}>{fromUser?.name}</span>
          <span className={`${name} col-start-3`}>{toUser?.name}</span>
        </>}
      </div>
    </div>
  );
}
