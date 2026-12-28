// src/utils/splitForm.ts
// Lògica pura del repartiment al formulari de despesa (sense React, testejable).

import { Expense, SplitType, TripUser, UserId } from '../types';
import { SPLIT_TYPES } from './constants';
import { getHeadcount } from './participants';

// El que tria l'usuari. 'percent' i 'shares' es desen igual (splitType 'shares').
export type SplitMode = 'equal' | 'exact' | 'shares' | 'percent';
export type SplitInputs = Record<UserId, string>;
export type SplitInputsByMode = Record<Exclude<SplitMode, 'equal'>, SplitInputs>;

// Marge en punts percentuals: permet 3 × 33,3 = 99,9 o 6 × 16,7 = 100,2.
// La diferència no es perd, el càlcul reparteix sempre el 100% de l'import.
export const PERCENT_TOLERANCE = 0.5;

export const toSplitType = (mode: SplitMode): SplitType =>
  mode === 'percent' ? SPLIT_TYPES.SHARES : mode;

export const parseSplitInput = (value: string | undefined): number => {
  const parsed = parseFloat((value || '0').replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
};

export const getPercentStats = (inputs: SplitInputs) => {
  const total = Object.values(inputs).reduce((sum, value) => sum + parseSplitInput(value), 0);
  // Arrodonim a centèsimes per no arrossegar errors de coma flotant (0.1 + 0.2).
  const remainder = Math.round((100 - total) * 100) / 100;
  return {
    remainder,
    isComplete: Math.abs(remainder) <= PERCENT_TOLERANCE,
    isOver: remainder < -PERCENT_TOLERANCE
  };
};

/** Parts inicials: cada participant compta per les persones que representa. */
export const buildDefaultShares = (users: TripUser[], includedIds?: UserId[]): SplitInputs => {
  const included = includedIds && new Set(includedIds);
  return Object.fromEntries(
    users
      .filter(u => !included || included.has(u.id))
      .map(u => [u.id, String(getHeadcount(u))])
  );
};

/**
 * Mode amb què s'obre el formulari. Una despesa nova comença "per parts" si algun
 * participant representa més d'una persona; si no, equitativa com sempre.
 *
 * A la base de dades un percentatge i unes parts són iguals, així que en editar
 * mirem si sumen 100: si no ho féssim, un 60/40 es reobriria com a parts i es
 * podria desar desquadrat sense cap avís.
 */
export const getInitialSplitMode = (expense: Expense | null, users: TripUser[]): SplitMode => {
  if (!expense) return users.some(u => getHeadcount(u) > 1) ? 'shares' : 'equal';
  if (expense.splitType !== SPLIT_TYPES.SHARES) return expense.splitType || 'equal';

  const total = Object.values(expense.splitDetails || {}).reduce((sum, v) => sum + v, 0) / 100;
  return Math.abs(total - 100) <= PERCENT_TOLERANCE ? 'percent' : 'shares';
};

/**
 * Valors inicials de cada mode, per separat: així canviar d'"Exacte" a "Parts" no
 * converteix 30 € en 30 parts.
 */
export const getInitialSplitInputs = (expense: Expense | null, users: TripUser[]): SplitInputsByMode => {
  const inputs: SplitInputsByMode = {
    exact: {},
    shares: buildDefaultShares(users, expense?.involved),
    percent: {}
  };

  const mode = getInitialSplitMode(expense, users);
  if (!expense?.splitDetails || mode === 'equal') return inputs;

  inputs[mode] = Object.fromEntries(
    Object.entries(expense.splitDetails).map(([uid, value]) => [
      uid,
      mode === 'exact' ? (value / 100).toFixed(2) : String(value / 100)
    ])
  );
  return inputs;
};
