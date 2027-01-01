// src/utils/participants.ts

import { Balance, Expense, TripUser, unbrand } from '../types';
import { BUSINESS_RULES } from '../config/businessRules';

/** Quantes persones representa un participant (1 si no s'ha indicat mai). */
export const getHeadcount = (user: Pick<TripUser, 'headcount'>): number => {
  const value = user.headcount;
  return value && Number.isInteger(value) && value > 0 ? value : 1;
};

export const formatHeadcount = (count: number): string =>
  count === 1 ? '1 persona' : `${count} persones`;

export const getActiveUsers = (users: TripUser[]): TripUser[] =>
  users.filter(u => !u.isDeleted);

/** Total de persones reals del grup, comptant parelles i famílies senceres. */
export const countPeople = (users: TripUser[]): number =>
  getActiveUsers(users).reduce((total, u) => total + getHeadcount(u), 0);

/**
 * Participants que ha d'oferir el formulari de despesa: els actius i, si s'edita una
 * despesa antiga, també els eliminats que hi surten (si no, desar-la els en trauria).
 */
export const getSelectableUsers = (users: TripUser[], expense?: Expense | null): TripUser[] => {
  const referencedIds = new Set(expense ? [expense.payer, ...expense.involved] : []);
  return users.filter(u => !u.isDeleted || referencedIds.has(u.id));
};

/**
 * Abans es desava el correu de qui creava el grup: l'app no el feia servir, i el podia
 * llegir qualsevol amb el codi. `TripUser` ja no el té, però els grups antics encara sí.
 */
export const hasStoredEmail = (users: TripUser[]): boolean =>
  users.some(u => typeof u === 'object' && u !== null && 'email' in u);

export const removeStoredEmails = (users: TripUser[]): TripUser[] =>
  users.map(u => {
    if (!hasStoredEmail([u])) return u;
    const clean: TripUser & { email?: string } = { ...u };
    delete clean.email;
    return clean;
  });

/** Amaga els participants eliminats que ja estan al dia; si encara hi ha saldo, es veuen. */
export const getVisibleBalances = (balances: Balance[], users: TripUser[]): Balance[] => {
  const deletedIds = new Set(users.filter(u => u.isDeleted).map(u => u.id));
  return balances.filter(b =>
    !deletedIds.has(b.userId) || Math.abs(unbrand(b.amount)) >= BUSINESS_RULES.SETTLED_TOLERANCE_MARGIN
  );
};
