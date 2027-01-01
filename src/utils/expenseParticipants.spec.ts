import { describe, it, expect } from 'vitest';
import {
  getInitialReceiver, addParticipant, describeSplit, findMissingParticipants, getExpenseShare, getKnownRoster, getParticipantIds, hasSameSplit
} from './expenseParticipants';
import { Expense, TripUser, toCents } from '../types';

const toni: TripUser = { id: 'toni', name: 'Toni' };
const francesc: TripUser = { id: 'francesc', name: 'Francesc' };
const marta: TripUser = { id: 'marta', name: 'Marta' };
const group = [toni, francesc, marta];

const expense = (overrides: Partial<Expense> = {}): Expense => ({
  id: 'casa', title: 'Casa', amount: toCents(90000), payer: 'francesc', category: 'home',
  involved: ['toni', 'francesc'], date: '2026-12-28', splitType: 'equal', ...overrides
});
const cents = (details: Record<string, number>) => details as Expense['splitDetails'];
const missingNames = (expenses: Expense[], users = group) =>
  findMissingParticipants(expenses, users).map(m => `${m.user.name}:${m.expenses.map(e => e.id).join('+')}`);

describe('qui participa', () => {
  it('fa servir el mateix criteri que el motor de càlcul', () => {
    expect([...getParticipantIds(expense(), group)]).toEqual(['toni', 'francesc']);
    expect([...getParticipantIds(expense({ involved: [] }), group)]).toHaveLength(3);
    expect([...getParticipantIds(expense({ splitType: 'shares', splitDetails: cents({ toni: 100, marta: 0 }) }), group)]).toEqual(['toni']);
  });

  it('en mode exacte, el pagador compta si assumeix la resta', () => {
    const partial = expense({ splitType: 'exact', splitDetails: cents({ toni: 30000 }) });
    const full = expense({ splitType: 'exact', splitDetails: cents({ toni: 90000 }) });
    expect([...getParticipantIds(partial, group)]).toEqual(['toni', 'francesc']);
    expect([...getParticipantIds(full, group)]).toEqual(['toni']);
  });
});

describe('describeSplit', () => {
  it('diu entre quants es reparteix i com', () => {
    expect(describeSplit(expense(), group)).toBe('entre 2 de 3');
    expect(describeSplit(expense({ involved: ['toni', 'francesc', 'marta'] }), group)).toBe('entre tots');
    expect(describeSplit(expense({ splitType: 'shares', splitDetails: cents({ toni: 200, francesc: 100 }) }), group)).toBe('entre 2 de 3 · per parts');
    expect(describeSplit(expense({ splitType: 'shares', splitDetails: cents({ toni: 6000, francesc: 4000 }) }), group)).toBe('entre 2 de 3 · en %');
  });

  it('un membre eliminat només compta a les despeses on surt', () => {
    const users = [toni, francesc, { ...marta, isDeleted: true }];
    expect(describeSplit(expense(), users)).toBe('entre tots');
    expect(describeSplit(expense({ involved: ['toni', 'marta'] }), users)).toBe('entre 2 de 3');
  });

  it('no diu res en transferències ni en grups d\'un sol membre', () => {
    expect(describeSplit(expense({ category: 'transfer' }), group)).toBe('');
    expect(describeSplit(expense({ payer: 'toni', involved: ['toni'] }), [toni])).toBe('');
  });
});

describe('findMissingParticipants', () => {
  it('avisa de qui s\'ha unit després (despesa antiga, sense roster)', () => {
    expect(missingNames([expense()])).toEqual(['Marta:casa']);
  });

  it('en despeses antigues no avisa de qui ja surt en alguna altra', () => {
    expect(missingNames([expense(), expense({ id: 'sopar', involved: ['toni', 'marta'] })])).toEqual([]);
  });

  it('amb roster distingeix qui no hi era de qui es va excloure a propòsit', () => {
    expect(missingNames([expense({ roster: ['toni', 'francesc'] })])).toEqual(['Marta:casa']);
    expect(missingNames([expense({ roster: ['toni', 'francesc', 'marta'] })])).toEqual([]);
  });

  it('una despesa nova amb la Marta no tapa l\'avís de l\'antiga', () => {
    const nova = expense({ id: 'nova', involved: ['toni', 'francesc', 'marta'], roster: ['toni', 'francesc', 'marta'] });
    expect(missingNames([expense(), nova])).toEqual(['Marta:casa']);
  });

  it('no avisa per eliminats, transferències, imports exactes ni percentatges', () => {
    expect(missingNames([expense()], [toni, francesc, { ...marta, isDeleted: true }])).toEqual([]);
    expect(missingNames([
      expense({ category: 'transfer' }),
      expense({ splitType: 'exact', splitDetails: cents({ toni: 90000 }) }),
      expense({ splitType: 'shares', splitDetails: cents({ toni: 5000, francesc: 5000 }) })
    ])).toEqual([]);
  });

  it('decidir sobre la Marta no amaga en Pere, que també falta', () => {
    const pere: TripUser = { id: 'pere', name: 'Pere' };
    const users = [...group, pere];
    const original = expense();
    const decided = expense({ roster: [...getKnownRoster(original, [original], users), 'marta'] });
    expect(missingNames([decided], users)).toEqual(['Pere:casa']);
  });
});

describe('addParticipant', () => {
  const apply = (e: Expense, user: TripUser, users: TripUser[]) => ({ ...e, ...addParticipant(e, user, users) });
  const shares = (e: Expense, users: TripUser[]) => users.map(u => getExpenseShare(e, u.id, users));

  it('continua equitativa si tothom compta per 1', () => {
    const updated = apply(expense(), marta, group);
    expect(updated.splitType).toBe('equal');
    expect(shares(updated, group)).toEqual([30000, 30000, 30000]);
  });

  it('passa a repartir-se per persones si hi ha parelles o famílies', () => {
    const users = [{ ...toni, headcount: 2 }, { ...francesc, headcount: 2 }, marta];
    const updated = apply(expense(), marta, users);
    expect(updated.splitType).toBe('shares');
    expect(shares(updated, users)).toEqual([36000, 36000, 18000]);
  });

  it('en una despesa per parts respecta les parts que ja hi havia', () => {
    const family = { ...marta, headcount: 3 };
    const updated = apply(expense({ splitType: 'shares', splitDetails: cents({ toni: 100, francesc: 200 }) }), family, [toni, francesc, family]);
    expect(updated.splitDetails).toEqual({ toni: 100, francesc: 200, marta: 300 });
    expect(updated.involved).toEqual(['toni', 'francesc', 'marta']);
  });
});

describe('hasSameSplit', () => {
  it('detecta canvis de repartiment encara que import i títol siguin iguals', () => {
    expect(hasSameSplit(expense(), expense())).toBe(true);
    expect(hasSameSplit(expense(), expense({ involved: ['toni', 'francesc', 'marta'] }))).toBe(false);
    const parts = (n: number) => expense({ splitType: 'shares', splitDetails: cents({ toni: n, francesc: 100 }) });
    expect(hasSameSplit(parts(100), parts(200))).toBe(false);
    expect(hasSameSplit(expense(), parts(100))).toBe(false);
  });
});

describe('getInitialReceiver', () => {
  const transfer = (involved: string[]) => expense({ category: 'transfer', payer: 'francesc', involved });

  it('en una transferència desada, qui va rebre els diners', () => {
    expect(getInitialReceiver(transfer(['toni']), group, 'francesc')).toBe('toni');
  });

  it('s\'ha de triar si abans s\'havia repartit entre uns quants o rebia qui pagava', () => {
    expect(getInitialReceiver(transfer(['toni', 'francesc', 'marta']), group, 'francesc')).toBe('');
    expect(getInitialReceiver(transfer(['francesc']), group, 'francesc')).toBe('');
  });

  it('en una de nova només se sap si el grup és de dues persones', () => {
    expect(getInitialReceiver(null, [toni, francesc], 'toni')).toBe('francesc');
    expect(getInitialReceiver(null, group, 'toni')).toBe('');
    expect(getInitialReceiver(null, [toni], 'toni')).toBe('');
  });
});
