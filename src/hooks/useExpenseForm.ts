// src/hooks/useExpenseForm.ts

import { useState, useMemo } from 'react';
import { CategoryId, TripUser, Expense, Currency } from '../types';
import { toExpenseCategory } from '../utils/categories';
import {
  SplitInputsByMode, SplitMode, getInitialSplitInputs, getInitialSplitMode,
  getPercentStats, parseSplitInput, toSplitType
} from '../utils/splitForm';
import { getInitialReceiver, isTransfer as isTransferExpense } from '../utils/expenseParticipants';
import { ExpenseSchema } from '../utils/validation';
import { z } from 'zod';
import { ToastType } from '../components/Toast';

type ExpenseFormData = z.infer<typeof ExpenseSchema>;

interface ExpenseFormState {
  title: string;
  amount: string;
  payer: string;
  category: string;
  date: string;
  splitMode: SplitMode;
  involved: string[];
  /** Qui rep els diners; només compta si és una transferència. */
  receiver: string;
  splitInputs: SplitInputsByMode;
}

interface UseExpenseFormProps {
  initialData: Expense | null;
  users: TripUser[];
  currency: Currency; 
  defaultPayerId: string;
  onSubmit: (data: ExpenseFormData) => Promise<void>;
  showToast?: (msg: string, type: ToastType) => void;
}

export function useExpenseForm({ initialData, users, defaultPayerId, onSubmit, showToast }: UseExpenseFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Qui hi havia en OBRIR el formulari: si algú s'uneix mentre s'omple, no ha de
  // constar com a exclòs a propòsit.
  const [initialRoster] = useState(() => users.map(u => u.id));

  // --- ESTAT INICIAL ---
  const initialAmount = initialData 
    ? (initialData.amount / 100).toFixed(2) 
    : '';

  const [formState, setFormState] = useState<ExpenseFormState>(() => ({
    title: initialData?.title || '',
    amount: initialAmount,
    payer: initialData?.payer || defaultPayerId,
    category: toExpenseCategory(initialData?.category),
    date: initialData?.date || new Date().toISOString().split('T')[0],
    splitMode: getInitialSplitMode(initialData, users),
    involved: initialData?.involved || users.map(u => u.id),
    receiver: getInitialReceiver(initialData, users, initialData?.payer || defaultPayerId),
    splitInputs: getInitialSplitInputs(initialData, users)
  }));

  const { splitInputs } = formState;
  const isTransfer = isTransferExpense({ category: formState.category as CategoryId });
  // Una transferència no es reparteix: va sencera a qui la rep.
  const splitMode: SplitMode = isTransfer ? 'equal' : formState.splitMode;

  // --- SETTERS ---
  const setters = {
    setTitle: (v: string) => setFormState(s => ({ ...s, title: v })),
    setAmount: (v: string) => setFormState(s => ({ ...s, amount: v })),
    // Si passa a pagar qui rebia els diners, es giren els papers.
    setPayer: (v: string) => setFormState(s => ({ ...s, payer: v, receiver: s.receiver === v ? s.payer : s.receiver })),
    setReceiver: (v: string) => setFormState(s => ({ ...s, receiver: v })),
    setCategory: (v: string) => setFormState(s => ({ ...s, category: v })),
    setDate: (v: string) => setFormState(s => ({ ...s, date: v })),
    setSplitMode: (v: SplitMode) => setFormState(s => ({ ...s, splitMode: v })),
  };

  // --- LOGIC ---
  const logic = {
    toggleInvolved: (uid: string) => {
      setFormState(prev => {
        const newInvolved = prev.involved.includes(uid)
          ? prev.involved.filter(id => id !== uid)
          : [...prev.involved, uid];
        return { ...prev, involved: newInvolved };
      });
    },
    
    handleDetailChange: (uid: string, value: string) => {
      setFormState(prev => {
        if (prev.splitMode === 'equal') return prev;
        return {
          ...prev,
          splitInputs: {
            ...prev.splitInputs,
            [prev.splitMode]: { ...prev.splitInputs[prev.splitMode], [uid]: value }
          }
        };
      });
    },

    handleSubmit: async (e: React.FormEvent) => {
      e.preventDefault();

      // [MILLORA PWA]: Hem eliminat el bloqueig offline. 
      // Si no hi ha xarxa, guardem en local (Optimistic UI) sense interrompre l'usuari.

      setIsSubmitting(true);

      try {
        // En mode Exacte/Per parts, qui deu diners de veritat el determinen les
        // entrades positives de splitDetails, no el selector d'"involucrats"
        // (que es desactiva fora del mode Igual). Sincronitzem els dos abans de
        // desar perquè `involved` no es quedi apuntant a gent sense cap participació.
        const positiveDetails = splitMode === 'equal'
          ? undefined
          : Object.fromEntries(
              Object.entries(splitInputs[splitMode]).filter(([, v]) => parseSplitInput(v) > 0)
            );

        const involved = isTransfer ? [formState.receiver] : positiveDetails ? Object.keys(positiveDetails) : formState.involved;

        // En editar no donem per decidits els que encara falten: només s'hi sumen
        // els que s'han inclòs. Les despeses antigues continuen sense `roster`.
        const roster = initialData
          ? initialData.roster && [...new Set([...initialData.roster, ...involved])]
          : initialRoster;

        const rawData = {
          ...formState,
          id: initialData?.id,
          title: formState.title.trim() || (isTransfer ? 'Transferència' : ''),
          splitType: toSplitType(splitMode),
          involved,
          splitDetails: positiveDetails,
          roster
        };

        const validatedData = ExpenseSchema.parse(rawData);

        await onSubmit(validatedData);

      } catch (error) {
        console.error("Validation Error:", error);
        
        if (error instanceof z.ZodError) {
             const firstMsg = error.issues[0]?.message || 'Error de validació';
             
             if (showToast) {
               showToast(firstMsg, 'error');
             } else {
               alert(firstMsg);
             }
        }
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  // --- COMPUTED: EXACT SPLIT STATS ---
  const exactSplitStats = useMemo(() => {
    if (splitMode !== 'exact') return null;

    const parseQuick = (val: string) => {
      const clean = val.replace(/,/g, '.');
      const num = parseFloat(clean);
      return isNaN(num) ? 0 : Math.round(num * 100);
    };

    const totalCents = parseQuick(formState.amount);
    const allocatedCents = Object.values(splitInputs.exact)
      .reduce((acc, val) => acc + parseQuick(val), 0);
    
    const remainderCents = totalCents - allocatedCents;

    return {
      totalCents,
      allocatedCents,
      remainderCents,
      isFullyAllocated: remainderCents === 0,
      isOverAllocated: remainderCents < 0
    };
  }, [formState.amount, splitInputs.exact, splitMode]);

  // --- COMPUTED: PERCENT SPLIT STATS ---
  const percentSplitStats = useMemo(
    () => (splitMode === 'percent' ? getPercentStats(splitInputs.percent) : null),
    [splitInputs.percent, splitMode]
  );

  // Valors del mode actiu (en mode equitatiu no n'hi ha).
  const activeInputs = splitMode === 'equal' ? {} : splitInputs[splitMode];

  return { formState, isTransfer, activeInputs, setters, logic, isSubmitting, exactSplitStats, percentSplitStats };
}