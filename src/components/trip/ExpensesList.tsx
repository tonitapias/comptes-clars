// src/components/trip/ExpensesList.tsx
import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { Search, ArrowRightLeft, Calendar, Paperclip, Loader2, X, ArrowRight } from 'lucide-react'; 
import { CATEGORIES } from '../../utils/constants';
import { Expense, CategoryId, Payment, TripUser, Currency, } from '../../types';
import { formatCurrency, formatDateDisplay, getPaymentMethodLabel, isSameCalendarDay } from '../../utils/formatters';
import { describeSplit, hasSameSplit } from '../../utils/expenseParticipants';
import PendingBadge from './PendingBadge';
import { focusInside, focusRing, iconButton, muted, optionOff, optionOn } from '../styles';
import { useTripExpenses, useTripMeta } from '../../context/TripContext'; 
import { useHapticFeedback } from '../../hooks/useHapticFeedback';

interface ExpensesListProps {
  expenses: Expense[];
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  filterCategory: CategoryId | 'all';
  setFilterCategory: (c: CategoryId | 'all') => void;
  onEdit: (e: Expense | null) => void;
  /** Les liquidacions surten a la llista, però no són despeses: tenen la seva finestra. */
  onOpenPayment: (payment: Payment) => void;
  isSearching: boolean;
}

const PAGE_SIZE = 20;

const STATIC_CATEGORY_MAP = new Map<CategoryId | string, typeof CATEGORIES[0]>(
  CATEGORIES.map(c => [c.id, c])
);

const ExpenseSkeleton = () => (
  <div className="flex items-center gap-3 p-4 rounded-[1.5rem] bg-white/60 dark:bg-cacau animate-pulse">
    <div className="w-11 h-11 rounded-full bg-cacau/10 dark:bg-clar/10 shrink-0" />
    <div className="flex-1 space-y-2">
       <div className="h-4 rounded-full bg-cacau/10 dark:bg-clar/10 w-1/2" />
       <div className="h-3 rounded-full bg-cacau/10 dark:bg-clar/10 w-1/4" />
    </div>
  </div>
);

interface MemoizedExpenseItemProps {
  expense: Expense;
  showDateHeader: boolean;
  displayDate: string;
  isToday: boolean;
  payerName: string;
  involvedName: string;
  splitLabel: string;
  category: typeof CATEGORIES[0];
  isTransfer: boolean;
  isPending: boolean;
  currency: Currency;
  onEdit: (e: Expense | null) => void;
  trigger: (type: string) => void;
}

// [FASE 2 MILLORA]: Comparador profund per blindar els re-renders innecessaris
const arePropsEqual = (prev: MemoizedExpenseItemProps, next: MemoizedExpenseItemProps) => {
  return (
    prev.expense.id === next.expense.id &&
    prev.expense.amount === next.expense.amount &&
    prev.expense.title === next.expense.title &&
    prev.expense.date === next.expense.date &&
    prev.expense.category === next.expense.category &&
    // Sense això, canviar només el repartiment deixava la fila amb la despesa antiga:
    // en tornar-la a obrir i desar, es perdia el canvi.
    hasSameSplit(prev.expense, next.expense) &&
    prev.showDateHeader === next.showDateHeader &&
    prev.payerName === next.payerName &&
    prev.involvedName === next.involvedName &&
    prev.splitLabel === next.splitLabel &&
    prev.isPending === next.isPending &&
    prev.currency.code === next.currency.code
  );
};

const MemoizedExpenseItem = React.memo(({
  expense,
  showDateHeader,
  displayDate,
  isToday,
  payerName,
  involvedName,
  splitLabel,
  category,
  isTransfer,
  isPending,
  currency,
  onEdit,
  trigger
}: MemoizedExpenseItemProps) => {
  return (
    <React.Fragment>
      {showDateHeader && (
        <li className="pt-4 first:pt-0">
          <h3 className={`flex items-center gap-1.5 text-sm font-bold ${muted}`}>
            <Calendar size={15} strokeWidth={2.25} aria-hidden="true" />
            {isToday ? 'Avui' : displayDate}
          </h3>
        </li>
      )}

      <li className="relative">
        {/* Punt de la línia del temps */}
        <span aria-hidden="true" className={`absolute top-1/2 -mt-[7px] -left-[29px] sm:-left-[37px] w-3.5 h-3.5 rounded-full border-[3px] bg-clar dark:bg-cacau-dark ${isTransfer ? 'border-emerald-600 dark:border-emerald-400' : 'border-indigo-300 dark:border-[#8a6558]'}`} />
        <button 
          type="button"
          onClick={() => { trigger('light'); onEdit(expense); }}
          className={`w-full text-left p-3 sm:p-3.5 rounded-[1.25rem] border-2 border-transparent bg-white dark:bg-cacau hover:border-cacau dark:hover:border-clar transition-colors ${focusInside}`}
        >
          <span className="flex items-center gap-3">
            <span className={`w-11 h-11 shrink-0 flex items-center justify-center rounded-[0.875rem] ${category.color}`}>
              {isTransfer ? <ArrowRightLeft size={20} strokeWidth={2.25} /> : <category.icon size={20} strokeWidth={2.25} />}
            </span>

            {/* Si l'import és llarg i la pantalla estreta, baixa a sota del títol */}
            <span className="flex-1 min-w-0 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex-1 basis-28 min-w-0">
              <span className="font-bold leading-snug line-clamp-2 [overflow-wrap:anywhere]">{expense.title}</span>
              <span className={`mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm ${muted}`}>
                <span className="[overflow-wrap:anywhere]">{payerName}</span>
                {isTransfer && <><ArrowRight size={14} strokeWidth={2.25} role="img" aria-label="paga a" /><span className="[overflow-wrap:anywhere]">{involvedName}</span></>}
                {splitLabel && <span>· {splitLabel}</span>}
                {expense.receiptUrl && <Paperclip size={14} role="img" aria-label="Amb rebut" />}
              </span>
            </span>

            <span className={`font-extrabold tabular-nums whitespace-nowrap ${isTransfer ? 'text-emerald-700 dark:text-emerald-400' : ''}`}>
              {formatCurrency(expense.amount, currency)}
            </span>
            </span>
          </span>
          {isPending && <PendingBadge />}
        </button>
      </li>
    </React.Fragment>
  );
}, arePropsEqual); // <-- Injectem el comparador estricte aquí

export default function ExpensesList({ 
  expenses, 
  searchQuery, 
  setSearchQuery, 
  filterCategory, 
  setFilterCategory,
  onEdit,
  onOpenPayment,
  isSearching
}: ExpensesListProps) {
  const { tripData } = useTripMeta(); 
  const { pendingIds } = useTripExpenses();
  const { trigger } = useHapticFeedback();
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const observerTarget = useRef<HTMLDivElement>(null);

  const userMap = useMemo(() => {
    const tripUsers = tripData?.users || [];
    if (!tripUsers.length) return {};
    return tripUsers.reduce((acc, user) => {
      acc[user.id] = user;
      return acc;
    }, {} as Record<string, TripUser>);
  }, [tripData?.users]);

  const getUserName = useCallback((id: string) => userMap[id]?.name || 'Desconegut', [userMap]);

const mergedExpenses = useMemo(() => {
  const tripPayments = tripData?.payments || [];
  const mappedPayments: Expense[] = tripPayments.map(p => {
      const methodLabel = getPaymentMethodLabel(p.method);
      return {
          id: p.id,
          title: `Liquidació (${methodLabel})`,
          amount: p.amount,
          payer: p.from,
          involved: [p.to],
          category: 'transfer',
          date: p.date,
          splitType: 'equal'
      } as unknown as Expense;
  });

  const q = searchQuery.toLowerCase().trim();
  const cat = filterCategory;

  const filteredPayments = mappedPayments.filter(e => {
      if (cat !== 'all' && e.category !== cat) return false;
      if (q) {
          const searchStr = `${e.title} ${getUserName(e.payer)} ${e.involved.map(uid => getUserName(uid)).join(' ')}`.toLowerCase();
          if (!searchStr.includes(q)) return false;
      }
      return true;
  });

  return [...expenses, ...filteredPayments].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return String(b.id).localeCompare(String(a.id));
  });
}, [expenses, tripData?.payments, searchQuery, filterCategory, getUserName]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchQuery, filterCategory, mergedExpenses]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
            setVisibleCount((prev) => prev + PAGE_SIZE); 
        }
      },
      { threshold: 0.1, rootMargin: '400px' }
    );
    
    if (observerTarget.current) observer.observe(observerTarget.current);
    
    return () => observer.disconnect();
  }, [mergedExpenses.length, isSearching]); 

  const visibleExpenses = mergedExpenses.slice(0, visibleCount);
  const hasMore = visibleCount < mergedExpenses.length;

  if (!tripData) return null;
  const { currency } = tripData;

  const handleCategoryClick = (catId: CategoryId | 'all') => {
    trigger('light');
    setFilterCategory(catId);
  };

  return (
    <div className="min-h-[50vh] pb-28"> 
      
      {/* Cerca i categories: es queden a dalt en baixar */}
      <div className="sticky top-0 z-40 -mx-5 md:mx-0 pt-2 pb-4 bg-clar dark:bg-cacau-dark">
        <div className="relative mx-5 md:mx-0">
          <Search size={20} strokeWidth={2.25} className="absolute left-5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input 
            type="text"
            aria-label="Buscar despeses"
            placeholder="Buscar..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-12 pl-[3.25rem] pr-12 rounded-[1.0625rem] bg-white dark:bg-cacau border-2 border-transparent font-bold outline-none transition-colors focus:border-cacau dark:focus:border-clar placeholder:font-normal placeholder:text-cacau/75 dark:placeholder:text-clar/75"
          />
          {searchQuery && (
            <button type="button" aria-label="Esborrar la cerca" onClick={() => { trigger('light'); setSearchQuery(''); }} className={`absolute right-1 top-0.5 ${iconButton}`}>
              <X size={18} strokeWidth={2.25} />
            </button>
          )}
        </div>
        
        <div role="group" aria-label="Categories" className="mt-2.5 flex gap-2 overflow-x-auto no-scrollbar px-5 md:-mx-1 md:px-1 -my-1 py-1">
          {CATEGORIES.map(cat => {
            const isActive = filterCategory === cat.id;
            return (
              <button key={cat.id} type="button" aria-pressed={isActive} onClick={() => handleCategoryClick(cat.id)}
                className={`h-10 px-4 shrink-0 flex items-center gap-2 rounded-full whitespace-nowrap text-sm font-bold select-none transition-colors ${focusRing} ${isActive ? optionOn : `bg-white dark:bg-cacau ${optionOff}`}`}>
                <cat.icon size={16} strokeWidth={2.25} aria-hidden="true" />
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Línia del temps */}
      <div className={mergedExpenses.length > 0 ? 'relative pl-8 sm:pl-10 before:absolute before:left-[9px] before:top-1 before:bottom-0 before:w-0.5 before:bg-indigo-200 dark:before:bg-cacau-light' : ''}>
        {isSearching && mergedExpenses.length === 0 ? (
           <div className="space-y-2">
             {Array.from({ length: 3 }).map((_, i) => <ExpenseSkeleton key={i} />)}
           </div>
        ) : mergedExpenses.length === 0 ? (
            <p className="py-16 px-6 text-center text-lg rounded-[1.75rem] border-2 border-dashed border-cacau/25 dark:border-clar/25">
              {searchQuery ? "No s'ha trobat res." : "Cap despesa encara."}
            </p>
        ) : (
            <ul className="space-y-2.5">
              {visibleExpenses.map((expense, index) => {
                  const category = STATIC_CATEGORY_MAP.get(expense.category) || CATEGORIES[0];
                  const isTransfer = expense.category === 'transfer';
                  const payerName = getUserName(expense.payer);

                  const showDateHeader = index === 0 || expense.date !== visibleExpenses[index - 1].date;
                  const displayDate = formatDateDisplay(expense.date);
                  const isToday = isSameCalendarDay(expense.date, new Date());
                  
                  const payment = isTransfer ? tripData.payments?.find(p => p.id === expense.id) : undefined;
                  const involvedName = isTransfer && expense.involved[0] ? getUserName(expense.involved[0]) : '';

                  return (
                      <MemoizedExpenseItem 
                          key={expense.id}
                          expense={expense}
                          showDateHeader={showDateHeader}
                          displayDate={displayDate}
                          isToday={isToday}
                          payerName={payerName}
                          involvedName={involvedName}
                          splitLabel={describeSplit(expense, tripData.users)}
                          category={category}
                          isTransfer={isTransfer}
                          isPending={pendingIds.has(String(expense.id))}
                          currency={currency}
                          onEdit={payment ? () => onOpenPayment(payment) : onEdit}
                          trigger={trigger as (type: string) => void}
                      />
                  );
              })}
            </ul>
        )}
        
        {hasMore && !isSearching && (
          <div ref={observerTarget} className="h-24 flex items-center justify-center w-full pt-4">
             <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        )}
      </div>
    </div>
  );
}