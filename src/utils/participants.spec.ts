import { describe, it, expect } from 'vitest';
import { countPeople, getHeadcount, getSelectableUsers, getVisibleBalances } from './participants';
import { Expense, TripUser, toCents } from '../types';

const users: TripUser[] = [
  { id: 'anna', name: 'Anna' },
  { id: 'puig', name: 'Família Puig', headcount: 5 },
  { id: 'exmembre', name: 'Exmembre', headcount: 2, isDeleted: true }
];

const expense = (payer: string, involved: string[]) => ({ payer, involved }) as unknown as Expense;

describe('participants', () => {
  it('compta 1 persona si no s\'ha indicat, o si el valor desat no té sentit', () => {
    expect(getHeadcount({})).toBe(1);
    expect(getHeadcount({ headcount: 5 })).toBe(5);
    expect(getHeadcount({ headcount: 0 })).toBe(1);
    expect(getHeadcount({ headcount: 2.5 })).toBe(1);
  });

  it('el total de persones no compta els participants eliminats', () => {
    expect(countPeople(users)).toBe(6);
  });

  it('una despesa nova no ofereix els participants eliminats', () => {
    expect(getSelectableUsers(users).map(u => u.id)).toEqual(['anna', 'puig']);
  });

  it('editar una despesa antiga conserva els eliminats que hi surten', () => {
    expect(getSelectableUsers(users, expense('anna', ['anna', 'exmembre'])).map(u => u.id)).toContain('exmembre');
    expect(getSelectableUsers(users, expense('exmembre', ['anna'])).map(u => u.id)).toContain('exmembre');
    expect(getSelectableUsers(users, expense('anna', ['puig'])).map(u => u.id)).not.toContain('exmembre');
  });

  it('un eliminat només surt als balanços si encara té saldo', () => {
    const balances = (amount: number) => [
      { userId: 'anna', amount: toCents(0) },
      { userId: 'exmembre', amount: toCents(amount) }
    ];
    expect(getVisibleBalances(balances(1), users).map(b => b.userId)).toEqual(['anna']);
    expect(getVisibleBalances(balances(-500), users).map(b => b.userId)).toEqual(['anna', 'exmembre']);
  });
});
