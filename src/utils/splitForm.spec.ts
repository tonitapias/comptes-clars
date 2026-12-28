import { describe, it, expect } from 'vitest';
import { buildDefaultShares, getInitialSplitInputs, getInitialSplitMode, getPercentStats, toSplitType } from './splitForm';
import { Expense, SplitType, TripUser } from '../types';

const singles: TripUser[] = [{ id: 'a', name: 'Anna' }, { id: 'b', name: 'Bernat' }];
const mixed: TripUser[] = [...singles, { id: 'f', name: 'Família', headcount: 5 }];

const expense = (splitType: SplitType, splitDetails: Record<string, number> | undefined, involved = ['a', 'b']) =>
  ({ splitType, splitDetails, involved }) as unknown as Expense;

describe('splitForm', () => {
  it('omple les parts amb les persones de cada participant', () => {
    expect(buildDefaultShares(mixed)).toEqual({ a: '1', b: '1', f: '5' });
    expect(buildDefaultShares(mixed, ['a', 'f'])).toEqual({ a: '1', f: '5' });
  });

  it('una despesa nova comença per parts només si hi ha parelles o famílies', () => {
    expect(getInitialSplitMode(null, singles)).toBe('equal');
    expect(getInitialSplitMode(null, mixed)).toBe('shares');
  });

  it('una despesa antiga conserva el seu mode encara que després s\'indiquin persones', () => {
    expect(getInitialSplitMode(expense('equal', undefined), mixed)).toBe('equal');
    expect(getInitialSplitMode(expense('exact', { a: 1000 }), mixed)).toBe('exact');
    expect(getInitialSplitMode(expense('shares', { a: 100, b: 200 }), mixed)).toBe('shares');
  });

  it('un percentatge desat es reobre com a percentatge', () => {
    const saved = expense('shares', { a: 6000, b: 4000 });
    expect(getInitialSplitMode(saved, singles)).toBe('percent');
    expect(getInitialSplitInputs(saved, singles).percent).toEqual({ a: '60', b: '40' });
  });

  it('els valors desats no es barregen entre modes', () => {
    const inputs = getInitialSplitInputs(expense('exact', { a: 3050, b: 1000 }), singles);
    expect(inputs.exact).toEqual({ a: '30.50', b: '10.00' });
    expect(inputs.shares).toEqual({ a: '1', b: '1' });
    expect(inputs.percent).toEqual({});
  });

  it('les parts desades manen sobre les persones actuals del participant', () => {
    expect(getInitialSplitInputs(expense('shares', { a: 100, f: 300 }, ['a', 'f']), mixed).shares).toEqual({ a: '1', f: '3' });
  });

  it('detecta percentatges incomplets o passats', () => {
    expect(getPercentStats({ a: '30', b: '30' })).toEqual({ remainder: 40, isComplete: false, isOver: false });
    expect(getPercentStats({ a: '60', b: '50' })).toEqual({ remainder: -10, isComplete: false, isOver: true });
    expect(getPercentStats({})).toMatchObject({ remainder: 100, isComplete: false });
  });

  it('accepta l\'arrodoniment de dividir entre 3 o entre 6', () => {
    expect(getPercentStats({ a: '33.3', b: '33,3', c: '33.3' }).isComplete).toBe(true);
    expect(getPercentStats(Object.fromEntries('abcdef'.split('').map(k => [k, '16.7']))).isComplete).toBe(true);
  });

  it('parts i percentatges es desen com a shares', () => {
    expect(['equal', 'exact', 'shares', 'percent'].map(m => toSplitType(m as Parameters<typeof toSplitType>[0])))
      .toEqual(['equal', 'exact', 'shares', 'shares']);
  });
});
