import { describe, it, expect } from 'vitest';
import { canUnlinkAccount, claimGuest, findUserByAccount, getDefaultPayerId, getGuests, getOwnerUid, hasMovements, isNameTaken, unlinkAccount } from './guests';
import { calculateBalances } from '../services/billingService';
import { Expense, Payment, TripUser, toCents } from '../types';

const toni: TripUser = { id: 'toni', name: 'Toni', linkedUid: 'uid-toni', isAuth: true };
const pere: TripUser = { id: 'pere', name: 'Pere', linkedUid: null, isAuth: false, headcount: 2 };
const anna: TripUser = { id: 'anna', name: 'Anna' };
const exmembre: TripUser = { id: 'ex', name: 'Ex', linkedUid: null, isDeleted: true };
const users = [toni, pere, anna, exmembre];
const account = { uid: 'uid-pere', photoURL: 'https://example.test/p.png' };

const expense = (overrides: Partial<Expense> = {}): Expense => ({
  id: 'casa', title: 'Casa', amount: toCents(90000), payer: 'toni', category: 'home',
  involved: ['toni'], date: '2026-12-28', splitType: 'equal', ...overrides
});

describe('getGuests', () => {
  it('només ofereix fitxes actives sense compte', () => {
    expect(getGuests(users).map(u => u.id)).toEqual(['pere', 'anna']);
  });
});

describe('isNameTaken', () => {
  it('no distingeix majúscules, accents ni espais', () => {
    expect(isNameTaken('  PÈRE ', users)).toBe(true);
    expect(isNameTaken('Pere García', users)).toBe(false);
  });

  it('el nom d\'algú eliminat es pot tornar a fer servir', () => {
    expect(isNameTaken('Ex', users)).toBe(false);
  });
});

describe('claimGuest', () => {
  it('enllaça el compte a la mateixa fitxa, sense crear-ne cap', () => {
    const result = claimGuest(users, 'pere', account);
    expect(result).toHaveLength(users.length);
    expect(result[1]).toEqual({ ...pere, linkedUid: 'uid-pere', isAuth: true, photoUrl: account.photoURL });
    expect(result.filter((_, i) => i !== 1)).toEqual([toni, anna, exmembre]);
  });

  it('els balanços no canvien quan el convidat entra', () => {
    const expenses = [expense({ splitType: 'shares', involved: ['toni', 'pere'], splitDetails: { toni: 100, pere: 200 } as unknown as Expense['splitDetails'] })];
    const before = calculateBalances(expenses, users);
    expect(calculateBalances(expenses, claimGuest(users, 'pere', account))).toEqual(before);
    expect(before.find(b => b.userId === 'pere')?.amount).toBe(-60000);
  });

  it('si ja havia entrat com a nou, la fitxa sobrera desapareix del grup', () => {
    const duplicat: TripUser = { id: 'dup', name: 'Pere García', linkedUid: 'uid-pere', isAuth: true };
    const result = claimGuest([...users, duplicat], 'pere', account);
    expect(result.filter(u => u.linkedUid === 'uid-pere').map(u => u.id)).toEqual(['pere']);
    expect(result.find(u => u.id === 'dup')).toMatchObject({ isDeleted: true, linkedUid: null });
  });

  it('rebutja una fitxa ocupada, eliminada o inexistent', () => {
    ['toni', 'ex', 'no-hi-es'].forEach(id =>
      expect(() => claimGuest(users, id, account)).toThrow('ERRORS.GUEST_NOT_AVAILABLE'));
  });
});

describe('unlinkAccount', () => {
  it('desfà la vinculació i la fitxa torna a estar lliure', () => {
    const result = unlinkAccount(claimGuest(users, 'pere', account), 'pere');
    expect(findUserByAccount(result, 'uid-pere')).toBeUndefined();
    expect(getGuests(result).map(u => u.id)).toEqual(['pere', 'anna']);
    expect(result[1]).toMatchObject({ name: 'Pere', headcount: 2 });
  });
});

describe('getDefaultPayerId', () => {
  it('proposa qui apunta la despesa, encara que no sigui el primer de la llista', () => {
    expect(getDefaultPayerId([pere, { ...anna, linkedUid: 'uid-anna' }, toni], 'uid-toni')).toBe('toni');
  });

  it('si no surt a la llista o no hi ha sessió, proposa el primer', () => {
    expect(getDefaultPayerId([pere, toni], 'uid-altre')).toBe('pere');
    expect(getDefaultPayerId([pere, toni], undefined)).toBe('pere');
    expect(getDefaultPayerId([], 'uid-toni')).toBe('');
  });
});

describe('getOwnerUid', () => {
  it('mana `ownerId`; el primer membre només compta als grups antics que no en tenen', () => {
    expect(getOwnerUid({ ownerId: 'uid-toni', memberUids: ['uid-pere', 'uid-toni'] })).toBe('uid-toni');
    expect(getOwnerUid({ memberUids: ['uid-pere', 'uid-toni'] })).toBe('uid-pere');
  });
});

describe('canUnlinkAccount', () => {
  const trip = { ownerId: 'uid-toni', memberUids: ['uid-toni', 'uid-pere'] };
  const legacy = { memberUids: ['uid-toni', 'uid-pere'] };

  it('qualsevol membre pot desvincular un altre, però no qui ha creat el grup', () => {
    expect(canUnlinkAccount(trip, { linkedUid: 'uid-pere' }, 'uid-toni')).toBe(true);
    expect(canUnlinkAccount(trip, { linkedUid: 'uid-pere' }, 'uid-pere')).toBe(true);
    expect(canUnlinkAccount(trip, toni, 'uid-pere')).toBe(false);
    expect(canUnlinkAccount(trip, pere, 'uid-toni')).toBe(false);
  });

  it('qui ha creat el grup es pot desvincular a si mateix si no en perd la propietat', () => {
    expect(canUnlinkAccount(trip, toni, 'uid-toni')).toBe(true);
    expect(canUnlinkAccount(legacy, toni, 'uid-toni')).toBe(false);
  });
});

describe('hasMovements', () => {
  it('detecta despeses pagades o compartides, parts i liquidacions', () => {
    const payment: Payment = { id: 'p', from: 'toni', to: 'anna', amount: toCents(100), date: '', method: 'manual' };
    expect(hasMovements('pere', [expense()], [payment])).toBe(false);
    expect(hasMovements('toni', [expense()], [])).toBe(true);
    expect(hasMovements('pere', [expense({ involved: ['toni', 'pere'] })], [])).toBe(true);
    expect(hasMovements('pere', [expense({ splitType: 'shares', splitDetails: { pere: 100 } as unknown as Expense['splitDetails'] })], [])).toBe(true);
    expect(hasMovements('anna', [], [payment])).toBe(true);
  });
});
