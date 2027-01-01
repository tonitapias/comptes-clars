// src/utils/expenseParticipants.ts
// Qui participa a cada despesa i qui s'hi ha quedat fora per haver-se unit més tard.

import { Expense, MoneyCents, TripUser, UserId, toCents, unbrand } from '../types';
import { SPECIAL_CATEGORIES, calculateBalances } from '../services/billingService';
import { SPLIT_TYPES } from './constants';
import { getActiveUsers, getHeadcount } from './participants';
import { SplitMode, getInitialSplitMode } from './splitForm';

export interface MissingParticipant {
  user: TripUser;
  expenses: Expense[];
}

const MODE_LABELS: Record<SplitMode, string> = {
  equal: '',
  exact: ' · import exacte',
  shares: ' · per parts',
  percent: ' · en %'
};

export const isTransfer = (expense: Pick<Expense, 'category'>): boolean => expense.category === SPECIAL_CATEGORIES.TRANSFER;

/**
 * Qui rep els diners en obrir el formulari d'una transferència. Buit si s'ha de triar:
 * n'hi ha més d'un de possible o, en una d'antiga, s'havia repartit entre uns quants.
 */
export const getInitialReceiver = (expense: Expense | null, users: TripUser[], payerId: UserId): UserId => {
  const candidates = expense && isTransfer(expense) ? expense.involved : users.map(u => u.id).filter(id => id !== payerId);
  return candidates.length === 1 && candidates[0] !== payerId ? candidates[0] : '';
};

/** Participants que paguen alguna part de la despesa (mateix criteri que el motor de càlcul). */
export const getParticipantIds = (expense: Expense, users: TripUser[]): Set<UserId> => {
  const knownIds = new Set(users.map(u => u.id));

  if (expense.splitType !== SPLIT_TYPES.EXACT && expense.splitType !== SPLIT_TYPES.SHARES) {
    const involved = expense.involved?.length ? expense.involved : users.map(u => u.id);
    return new Set(involved.filter(id => knownIds.has(id)));
  }

  const details = Object.entries(expense.splitDetails || {}).filter(([id, value]) => knownIds.has(id) && value > 0);
  const ids = new Set(details.map(([id]) => id));

  // En mode exacte, el que no s'ha assignat a ningú ho assumeix el pagador.
  const assigned = details.reduce((sum, [, value]) => sum + unbrand(value), 0);
  const payerAbsorbsRest = expense.splitType === SPLIT_TYPES.EXACT && assigned < unbrand(expense.amount);
  if (payerAbsorbsRest || ids.size === 0) ids.add(expense.payer);

  return ids;
};

/** "entre 2 de 3 · per parts". Buit si no aporta res (transferències o grup d'un sol membre). */
export const describeSplit = (expense: Expense, users: TripUser[]): string => {
  if (isTransfer(expense)) return '';
  const participants = getParticipantIds(expense, users);
  const total = new Set([...getActiveUsers(users).map(u => u.id), ...participants]).size;
  if (total <= 1) return '';

  const count = participants.size === total ? 'entre tots' : `entre ${participants.size} de ${total}`;
  return count + MODE_LABELS[getInitialSplitMode(expense, users)];
};

/**
 * Només s'hi pot afegir algú automàticament si el repartiment es recalcula sol. Amb
 * imports exactes o percentatges s'ha de decidir a mà de qui es treu la part nova.
 */
export const canAddParticipant = (expense: Expense, users: TripUser[]): boolean => {
  const mode = getInitialSplitMode(expense, users);
  return !isTransfer(expense) && (mode === 'equal' || mode === 'shares');
};

/**
 * Participants que ja hi eren quan es va decidir qui pagava la despesa: si no hi
 * surten és perquè algú els en va excloure a propòsit, i no n'hem d'avisar.
 *
 * Les despeses noves ho desen a `roster`. Les antigues no el tenen; en aquestes
 * donem per conegut qui surt a alguna altra despesa antiga del grup.
 */
const buildRosterResolver = (expenses: Expense[], users: TripUser[]) => {
  const legacyIds = new Set<UserId>();
  expenses.forEach(expense => {
    if (expense.roster || isTransfer(expense)) return;
    legacyIds.add(expense.payer);
    getParticipantIds(expense, users).forEach(id => legacyIds.add(id));
  });
  return (expense: Expense): UserId[] => expense.roster || [...legacyIds];
};

export const getKnownRoster = (expense: Expense, expenses: Expense[], users: TripUser[]): UserId[] =>
  buildRosterResolver(expenses, users)(expense);

export const findMissingParticipants = (expenses: Expense[], users: TripUser[]): MissingParticipant[] => {
  const getRoster = buildRosterResolver(expenses, users);
  const candidates = expenses
    .filter(expense => canAddParticipant(expense, users))
    .map(expense => ({
      expense,
      accountedFor: new Set([...getRoster(expense), ...getParticipantIds(expense, users)])
    }));

  return getActiveUsers(users)
    .map(user => ({
      user,
      expenses: candidates.filter(c => !c.accountedFor.has(user.id)).map(c => c.expense)
    }))
    .filter(missing => missing.expenses.length > 0);
};

/**
 * Canvis per incloure `user` a la despesa. Una d'equitativa ho continua sent si
 * tothom compta per 1; si hi ha parelles o famílies, passa a repartir-se per persones.
 */
export const addParticipant = (
  expense: Expense,
  user: TripUser,
  users: TripUser[]
): Pick<Expense, 'involved' | 'splitType' | 'splitDetails'> => {
  const involved = [...getParticipantIds(expense, users), user.id];
  const personsToShares = (u: TripUser) => toCents(getHeadcount(u) * 100);

  if (expense.splitType === SPLIT_TYPES.SHARES) {
    return {
      involved,
      splitType: SPLIT_TYPES.SHARES,
      splitDetails: { ...expense.splitDetails, [user.id]: personsToShares(user) }
    };
  }

  const included = users.filter(u => involved.includes(u.id));
  if (included.every(u => getHeadcount(u) === 1)) {
    return { involved, splitType: SPLIT_TYPES.EQUAL };
  }
  return {
    involved,
    splitType: SPLIT_TYPES.SHARES,
    splitDetails: Object.fromEntries(included.map(u => [u.id, personsToShares(u)]))
  };
};

/** Part de la despesa que correspon a un participant, calculada amb el motor real. */
export const getExpenseShare = (expense: Expense, userId: UserId, users: TripUser[]): MoneyCents => {
  const balance = calculateBalances([expense], users).find(b => b.userId === userId);
  const paid = expense.payer === userId ? unbrand(expense.amount) : 0;
  return toCents(paid - (balance ? unbrand(balance.amount) : 0));
};

/** Compara tot el que afecta el repartiment (per saber si una fila ha de refrescar-se). */
export const hasSameSplit = (a: Expense, b: Expense): boolean => {
  if (a === b) return true;
  if (a.payer !== b.payer || a.splitType !== b.splitType) return false;
  if (a.involved.length !== b.involved.length || a.involved.some((id, i) => id !== b.involved[i])) return false;

  const detailsA = a.splitDetails || {};
  const detailsB = b.splitDetails || {};
  const keys = Object.keys(detailsA);
  return keys.length === Object.keys(detailsB).length && keys.every(id => detailsA[id] === detailsB[id])
    && (a.roster || []).join() === (b.roster || []).join();
};
