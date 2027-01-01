// src/components/trip/BalancesView.tsx
import { useMemo } from 'react';
import CategoryBars from './CategoryBars';
import Avatar from '../Avatar';
import { Balance, CategoryStat, TripUser, unbrand } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { useTripExpenses, useTripMeta } from '../../context/TripContext';
import { BUSINESS_RULES } from '../../config/businessRules';
import { muted } from '../styles';

interface BalancesViewProps {
  balances: Balance[];
  categoryStats: CategoryStat[];
  onFilterCategory?: (categoryId: string) => void;
}

export default function BalancesView({ balances, categoryStats, onFilterCategory }: BalancesViewProps) {
  const { tripData } = useTripMeta();
  const { expenses } = useTripExpenses();
  
  const userMap = useMemo(() => {
    if (!tripData?.users) return {};
    return tripData.users.reduce((acc, user) => {
      acc[user.id] = user;
      return acc;
    }, {} as Record<string, TripUser>);
  }, [tripData?.users]);

  // [FIX regles-dels-hooks]: aquest useMemo ha d'anar abans de qualsevol
  // "return" condicional (vegeu més avall) perquè l'ordre de hooks no depengui
  // de si tripData ja ha carregat.
  const sortedBalances = useMemo(() => {
    return [...balances].sort((a, b) => {
        const valA = unbrand(a.amount);
        const valB = unbrand(b.amount);
        const margin = BUSINESS_RULES.SETTLED_TOLERANCE_MARGIN;
        if (Math.abs(valA) < margin && Math.abs(valB) >= margin) return 1;
        if (Math.abs(valA) >= margin && Math.abs(valB) < margin) return -1;
        return valA - valB;
    });
  }, [balances]);

  if (!tripData) return null;
  const { currency } = tripData;

  return (
    <div className="space-y-8 pb-28">
      {categoryStats.length > 0 && (
        <CategoryBars stats={categoryStats} expenses={expenses} currency={currency} getUserName={id => userMap[id]?.name || 'Desconegut'} onSeeAll={id => onFilterCategory?.(id)} />
      )}

      <section>
        <h2 className="font-display font-bold text-lg leading-snug tracking-[-0.04em]">Balanç de membres</h2>

        <ul className="mt-4 space-y-2">
          {sortedBalances.map((balance) => {
            const isZero = Math.abs(unbrand(balance.amount)) < BUSINESS_RULES.SETTLED_TOLERANCE_MARGIN;
            const isCreditor = unbrand(balance.amount) > 0;
            const user = userMap[balance.userId];
            const userName = user?.name || 'Usuari';

            return (
              <li key={balance.userId} className="flex items-center gap-3 p-3.5 rounded-[1.25rem] bg-white dark:bg-cacau">
                <Avatar name={userName} photoUrl={user?.photoUrl} size="lg" />
                <p className="flex-1 min-w-0">
                  <span className="block font-bold leading-snug [overflow-wrap:anywhere]">{userName}</span>
                  <span className={`block text-sm ${muted}`}>{isZero ? 'Al dia' : isCreditor ? 'Recupera' : 'Deu'}</span>
                </p>
                {!isZero && (
                  <span className={`text-lg font-extrabold tabular-nums whitespace-nowrap ${isCreditor ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-300'}`}>
                    {isCreditor ? '+' : ''}{formatCurrency(balance.amount, currency)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}