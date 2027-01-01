import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { CategoryStat, Currency, Expense, unbrand } from '../../types';
import { SPECIAL_CATEGORIES } from '../../services/billingService';
import { useHapticFeedback } from '../../hooks/useHapticFeedback';
import { formatCurrency, formatDateDisplay } from '../../utils/formatters';

interface CategoryBarsProps {
  stats: CategoryStat[];
  expenses: Expense[];
  currency: Currency;
  getUserName: (userId: string) => string;
  onSeeAll: (categoryId: string) => void;
}

/** Despeses que es veuen en obrir una categoria; la resta, a la pestanya Despeses. */
const MAX_SHOWN = 4;

const rowFocus = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-clar';

const formatPercent = (value: number) => (value > 0 && value < 1 ? '<1%' : `${Math.round(value)}%`);

/** En què s'ha gastat. Cada fila s'obre igual amb el dit, el ratolí o el teclat i ensenya les seves despeses. */
export default function CategoryBars({ stats, expenses, currency, getUserName, onSeeAll }: CategoryBarsProps) {
  const { trigger } = useHapticFeedback();
  const [openId, setOpenId] = useState<string | null>(null);
  const openRow = useRef<HTMLLIElement>(null);

  // En obrir una fila se'n tanca una altra i tot es mou: la que s'ha tocat ha de quedar a la vista.
  useEffect(() => {
    if (openId) openRow.current?.scrollIntoView({ block: 'nearest' });
  }, [openId]);

  const widest = Math.max(...stats.map(s => s.percentage), 1);

  return (
    <section className="p-4 sm:p-7 rounded-[2rem] bg-cacau dark:bg-cacau-light text-clar">
      <h2 className="px-2 text-lg font-bold leading-snug">En què heu gastat</h2>

      <ul className="mt-3">
        {stats.map(stat => {
          const isOpen = openId === stat.id;
          const panelId = `category-${stat.id}`;
          const items = isOpen
            ? expenses.filter(e => (e.category || SPECIAL_CATEGORIES.OTHER) === stat.id).sort((a, b) => unbrand(b.amount) - unbrand(a.amount))
            : [];

          return (
            <li key={stat.id} ref={isOpen ? openRow : undefined} className={`scroll-mt-4 scroll-mb-24 ${isOpen ? 'my-1 rounded-2xl bg-clar/10' : ''}`}>
              <button type="button" aria-expanded={isOpen} aria-controls={isOpen ? panelId : undefined} onClick={() => { trigger('light'); setOpenId(isOpen ? null : stat.id); }}
                className={`w-full min-h-[3.25rem] px-2 py-2 flex items-center gap-3 rounded-2xl text-left transition-colors hover:bg-clar/10 ${rowFocus}`}>
                <span className={`w-9 h-9 shrink-0 flex items-center justify-center rounded-xl ${stat.color}`}>
                  <stat.icon size={17} strokeWidth={2.25} aria-hidden="true" />
                </span>

                {/* Al mòbil la barra va a sota del nom i l'import; amb més amplada, tot en una línia */}
                <span className="flex-1 min-w-0 sm:grid sm:grid-cols-[7.5rem_minmax(0,1fr)_minmax(6.5rem,auto)] sm:items-center sm:gap-4">
                  <span className="flex flex-wrap justify-between gap-x-3 font-bold leading-snug sm:contents">
                    <span>{stat.label}</span>
                    <span className="tabular-nums whitespace-nowrap sm:order-3 sm:text-right">{formatCurrency(stat.amount, currency)}</span>
                  </span>
                  <span className="mt-1.5 sm:mt-0 flex items-center gap-2 sm:order-2">
                    <span className="flex-1 min-w-0">
                      <span className={`block h-3 sm:h-4 min-w-[3px] rounded-r ${stat.barColor}`} style={{ width: `${(stat.percentage / widest) * 100}%` }} />
                    </span>
                    <span className="w-10 shrink-0 text-right text-sm text-clar/75 tabular-nums">{formatPercent(stat.percentage)}</span>
                  </span>
                </span>

                <ChevronDown size={18} strokeWidth={2.5} aria-hidden="true" className={`shrink-0 text-clar/75 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>

              {isOpen && (
                <div id={panelId} className="pl-14 pr-4 pb-3 animate-fade-in">
                  <ul>
                    {items.slice(0, MAX_SHOWN).map(expense => (
                      <li key={expense.id} className="py-1.5 flex items-baseline justify-between gap-3">
                        <span className="min-w-0">
                          <span className="block leading-snug [overflow-wrap:anywhere]">{expense.title}</span>
                          <span className="block text-sm text-clar/75">{getUserName(expense.payer)} · {formatDateDisplay(expense.date)}</span>
                        </span>
                        <span className="tabular-nums whitespace-nowrap">{formatCurrency(expense.amount, currency)}</span>
                      </li>
                    ))}
                  </ul>
                  <button type="button" onClick={() => { trigger('light'); onSeeAll(stat.id); }} className={`mt-1 -ml-3 min-h-[2.75rem] px-3 inline-flex items-center gap-2 rounded-xl text-left font-bold transition-colors hover:bg-clar/10 ${rowFocus}`}>
                    {items.length > MAX_SHOWN ? `Veure les ${items.length} despeses` : 'Veure a Despeses'}
                    <ArrowRight size={17} strokeWidth={2.5} aria-hidden="true" className="shrink-0" />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
