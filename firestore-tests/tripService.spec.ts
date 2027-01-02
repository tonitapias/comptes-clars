// firestore-tests/tripService.spec.ts
//
// El TripService de debò escrivint contra l'emulador amb les regles posades. Les proves
// de rules.spec.ts imiten el que envia l'app; aquestes fallen si l'app canvia i les
// regles no. Execució: npm run test:rules

import { readFileSync } from 'fs';
import { initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { Firestore, collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { Expense, Payment, TripData, TripUser, toCents } from '../src/types';
import { CURRENCIES } from '../src/utils/constants';

const session = vi.hoisted(() => ({
  db: undefined as Firestore | undefined,
  currentUser: null as { uid: string; displayName: string | null } | null,
}));

vi.mock('../src/config/firebase', () => ({
  get db() { return session.db; },
  auth: { get currentUser() { return session.currentUser; } },
  appId: 'comptes-clars-v1',
}));

const TRIP = 'artifacts/comptes-clars-v1/public/data/trips/trip_t1';
const [emuHost, emuPort] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');

let testEnv: RulesTestEnvironment;
let TripService: typeof import('../src/services/tripService').TripService;

const signIn = (uid: string, displayName: string | null = uid) => {
  session.db = testEnv.authenticatedContext(uid).firestore({ ignoreUndefinedProperties: true }) as unknown as Firestore;
  session.currentUser = { uid, displayName };
  return { uid, displayName, photoURL: null } as User;
};

const read = async <T>(path: string): Promise<T[]> => {
  let docs: T[] = [];
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    docs = (await getDocs(collection(ctx.firestore(), `${TRIP}/${path}`))).docs.map(d => ({ ...d.data(), id: d.id }) as T);
  });
  return docs;
};
const seed = (path: string, data: object) =>
  testEnv.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), path), data));

const users: TripUser[] = [
  { id: 'u-alice', name: 'Alice', linkedUid: 'alice', isAuth: true },
  { id: 'u-bob', name: 'Bob', linkedUid: 'bob', isAuth: true },
  { id: 'u-pere', name: 'Pere', linkedUid: null, isAuth: false, headcount: 2 },
];
const expense: Omit<Expense, 'id'> = {
  title: 'Sopar', amount: toCents(1000), payer: 'u-alice', category: 'food', involved: ['u-alice', 'u-bob'],
  date: '2027-01-02', splitType: 'equal', splitDetails: undefined, roster: ['u-alice', 'u-bob'],
};

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-comptes-clars-app',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: emuHost, port: Number(emuPort) },
  });
  signIn('alice');
  ({ TripService } = await import('../src/services/tripService'));
});
afterAll(() => testEnv.cleanup());

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seed(TRIP, { id: 't1', name: 'Viatge', ownerId: 'alice', memberUids: ['alice', 'bob'], users, isDeleted: false, isSettled: true, logs: [], payments: [] });
});

describe('TripService amb les regles posades', () => {
  it('crea un grup i hi apunta una despesa', async () => {
    signIn('carla');
    const trip = { id: 'nou', name: 'Nou', users: [{ id: 'u-carla', name: 'Carla', linkedUid: 'carla' }], expenses: [], currency: { code: 'EUR', symbol: '€', locale: 'ca-ES', name: 'Euro' }, createdAt: '2027-01-02' } as TripData;
    await TripService.createTrip(trip);
    expect(await TripService.addExpense('nou', expense)).toBe('synced');
  });

  it('afegeix, edita i esborra una despesa, i en queda constància', async () => {
    signIn('bob', null); // Sense nom al compte
    expect(await TripService.addExpense('t1', expense)).toBe('synced');
    const [created] = await read<Expense>('expenses');

    expect(await TripService.updateExpense('t1', String(created.id), { ...expense, title: 'Dinar', splitType: 'exact', splitDetails: { 'u-bob': toCents(1000) } })).toBe('synced');
    expect(await TripService.updateExpense('t1', String(created.id), { amount: toCents(2000) })).toBe('synced');
    expect((await read<Expense>('expenses'))[0]).toMatchObject({ title: 'Dinar', amount: 2000, splitDetails: { 'u-bob': 1000 } });

    expect(await TripService.deleteExpense('t1', String(created.id))).toBe('synced');
    expect(await read('expenses')).toHaveLength(0);
    expect(await read('logs')).toHaveLength(4);
  });

  it('esborra una despesa antiga amb un títol molt llarg', async () => {
    await seed(`${TRIP}/expenses/antiga`, { title: 'x'.repeat(900), amount: 10.5, payer: 'Pere', involved: [] });
    signIn('bob');
    expect(await TripService.deleteExpense('t1', 'antiga')).toBe('synced');
  });

  it('afegeix algú a despeses noves i antigues', async () => {
    await seed(`${TRIP}/expenses/nova`, { ...expense, splitDetails: {} });
    await seed(`${TRIP}/expenses/parts`, { ...expense, splitType: 'shares', splitDetails: { 'u-alice': 1.5, 'u-bob': 0, Pere: 1 } });
    await seed(`${TRIP}/expenses/antiga`, { title: 'Peatge', amount: 500, payer: 'u-alice', involved: ['u-alice', 'Anna, la veïna'], date: '2026-01-05' });
    signIn('bob');
    await TripService.addParticipantToExpenses('t1', 'u-pere', [
      { expenseId: 'nova', include: true, roster: ['u-alice'] },
      { expenseId: 'parts', include: true, roster: [] },
      { expenseId: 'antiga', include: true, roster: ['u-alice'] },
    ]);
    const added = await read<Expense>('expenses');
    expect(added.every(e => e.involved.includes('u-pere') && e.splitDetails?.['u-pere'] === 200)).toBe(true);

    await TripService.addParticipantToExpenses('t1', 'u-bob', [{ expenseId: 'antiga', include: false, roster: ['u-alice'] }]);
  });

  it('salda un deute amb qualsevol mètode i l\'anul·la un altre membre', async () => {
    signIn('bob');
    for (const method of ['manual', 'bizum', 'transfer', 'card']) {
      expect(await TripService.settleDebt('t1', { from: 'u-bob', to: 'u-alice', amount: toCents(1) }, method)).toBe('synced');
    }
    const payments = await read<Payment>('payments');
    expect(payments).toHaveLength(4);

    signIn('alice');
    for (const { id } of payments) expect(await TripService.deletePayment('t1', id, payments)).toBe('synced');
    expect(await read('payments')).toHaveLength(0);
  });

  it('canvia la configuració, els noms, les persones i els convidats', async () => {
    signIn('bob');
    expect(await TripService.updateTrip('t1', { name: 'Nom nou', createdAt: new Date().toISOString(), currency: CURRENCIES[1] })).toBe('synced');
    expect(await TripService.updateTrip('t1', { name: 'Nom nou', createdAt: new Date().toISOString(), currency: undefined })).toBe('synced');
    await TripService.updateTripSettledState('t1', false);
    await TripService.updateTripUserName('t1', 'u-pere', 'Pere Pi');
    await TripService.updateTripUserHeadcount('t1', 'u-pere', 3);
    await TripService.addGuest('t1', 'Marta', 1);
    await TripService.removeMember('t1', 'u-pere');
    expect(await read('logs')).toHaveLength(6);
  });

  it('s\'hi uneix algú, es queda una fitxa de convidat, se li desfà i surt del grup', async () => {
    const carla = signIn('carla', 'Carla');
    expect((await TripService.joinTrip('t1', carla)).status).toBe('choose');
    expect((await TripService.joinTrip('t1', carla, { guestId: null })).status).toBe('joined');
    await TripService.claimGuestProfile('t1', 'u-pere', carla);

    signIn('alice');
    await TripService.unlinkAccount('t1', 'u-pere');

    const dan = signIn('dan', 'Dan');
    expect((await TripService.joinTrip('t1', dan, { guestId: 'u-pere' })).status).toBe('joined');
    await TripService.leaveTrip('t1', 'u-pere');
    expect(await read('logs')).toHaveLength(5);
  });

  it('arregla els grups antics: treu els correus i fa fitxes dels noms', async () => {
    const trip = async () => {
      let data: Record<string, unknown> = {};
      await testEnv.withSecurityRulesDisabled(async (ctx) => { data = (await getDoc(doc(ctx.firestore(), TRIP))).data() ?? {}; });
      return data;
    };
    await seed(TRIP, { name: 'Antic', memberUids: ['alice'], users: users.map(u => ({ ...u, email: `${u.id}@exemple.cat` })) });
    signIn('alice');
    await TripService.getUserTrips('alice');
    await vi.waitFor(async () => expect((await trip()).users).toEqual(users), { timeout: 5000 });

    await seed(TRIP, { name: 'Antic', memberUids: ['alice'], users: ['Alice', 'Bob', 'Pere'], expenses: [] });
    const profiles = ['Alice', 'Bob', 'Pere'].map(name => ({ id: crypto.randomUUID(), name, isDeleted: false }));
    expect(await TripService.updateTrip('t1', { users: profiles, expenses: [] })).toBe('synced');
    expect((await trip()).users).toEqual(profiles);
  });

  it('el propietari elimina el grup amb tot el que té; un altre membre no pot', async () => {
    signIn('bob');
    await TripService.addExpense('t1', expense);
    await TripService.settleDebt('t1', { from: 'u-bob', to: 'u-alice', amount: toCents(500) }, 'bizum');
    await expect(TripService.deleteTrip('t1')).rejects.toThrow();
    expect(await read('expenses')).toHaveLength(1);

    signIn('alice');
    await TripService.deleteTrip('t1');
    expect([...await read('expenses'), ...await read('payments'), ...await read('logs')]).toHaveLength(0);
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      expect((await getDoc(doc(ctx.firestore(), TRIP))).exists()).toBe(false);
    });
  });
});

// Amb els reintents i les esperes, cada xoc pot durar uns quants segons.
describe('diverses persones canvien els participants alhora', { timeout: 20000 }, () => {
  // Cada mòbil té el seu client de Firestore i la seva còpia del servei: el de sobre
  // comparteix la sessió, i aquí cal que n'hi hagi unes quantes de vives alhora.
  const openPhone = async (uid: string) => {
    const db = testEnv.authenticatedContext(uid).firestore({ ignoreUndefinedProperties: true });
    const currentUser = { uid, displayName: uid, photoURL: null } as User;
    vi.resetModules();
    vi.doMock('../src/config/firebase', () => ({ db, auth: { currentUser }, appId: 'comptes-clars-v1' }));
    const { TripService: service } = await import('../src/services/tripService');
    return { uid, user: currentUser, service };
  };
  type Phone = Awaited<ReturnType<typeof openPhone>>;

  const members = ['a', 'b', 'c', 'd', 'e'];
  const newcomers = ['f', 'g', 'h', 'i', 'j'];
  const profiles: TripUser[] = members.map(uid => ({ id: `u-${uid}`, name: uid, linkedUid: uid, isAuth: true }));
  const phones: Record<string, Phone> = {};

  const readTrip = async () => {
    let trip = {} as TripData;
    await testEnv.withSecurityRulesDisabled(async (ctx) => { trip = (await getDoc(doc(ctx.firestore(), TRIP))).data() as TripData; });
    return trip;
  };
  const join = (uid: string) => phones[uid].service.joinTrip('t1', phones[uid].user, { guestId: null });

  beforeAll(async () => {
    for (const uid of [...members, ...newcomers]) phones[uid] = await openPhone(uid);
  });
  beforeEach(() => seed(TRIP, { id: 't1', name: 'Viatge', ownerId: 'a', memberUids: members, users: profiles, isDeleted: false, isSettled: true }));

  it('es desen tots els canvis de nom', async () => {
    await Promise.all(members.map(uid => phones[uid].service.updateTripUserName('t1', `u-${uid}`, `Nou ${uid}`)));
    expect((await readTrip()).users.map(u => u.name)).toEqual(members.map(uid => `Nou ${uid}`));
    expect(await read('logs')).toHaveLength(members.length);
  });

  it('es desen tots els convidats', async () => {
    await Promise.all(members.map(uid => phones[uid].service.addGuest('t1', `Convidat de ${uid}`, 1)));
    expect((await readTrip()).users.map(u => u.name).sort()).toEqual([...members, ...members.map(uid => `Convidat de ${uid}`)].sort());
    expect(await read('logs')).toHaveLength(members.length);
  });

  it('hi entra tothom, una sola vegada', async () => {
    await Promise.all(newcomers.map(join));
    const trip = await readTrip();
    expect(trip.users.map(u => u.linkedUid).sort()).toEqual([...members, ...newcomers]);
    expect([...(trip.memberUids ?? [])].sort()).toEqual([...members, ...newcomers]);
  });

  it('uns marxen, n\'expulsen un altre i hi entra gent sense que es perdi res', async () => {
    await Promise.all([
      phones.b.service.leaveTrip('t1', 'u-b'),
      phones.c.service.leaveTrip('t1', 'u-c'),
      phones.a.service.removeMember('t1', 'u-d'),
      phones.e.service.updateTripUserName('t1', 'u-e', 'Nou e'),
      join('f'),
      join('g'),
    ]);
    const trip = await readTrip();
    expect([...(trip.memberUids ?? [])].sort()).toEqual(['a', 'e', 'f', 'g']);
    expect(trip.users.filter(u => u.linkedUid).map(u => u.linkedUid).sort()).toEqual(['a', 'e', 'f', 'g']);
    expect(trip.users.find(u => u.id === 'u-b')).toMatchObject({ name: 'b', linkedUid: null, isAuth: false });
    expect(trip.users.find(u => u.id === 'u-d')).toMatchObject({ isDeleted: true, linkedUid: null });
    expect(trip.users.find(u => u.id === 'u-e')?.name).toBe('Nou e');
  });

  it('dues persones no afegeixen el mateix convidat', async () => {
    const results = await Promise.allSettled(['a', 'b'].map(uid => phones[uid].service.addGuest('t1', 'Marta', 1)));
    expect(results.map(r => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(results.find(r => r.status === 'rejected')).toMatchObject({ reason: { message: 'ERRORS.NAME_TAKEN' } });
    expect((await readTrip()).users.filter(u => u.name === 'Marta')).toHaveLength(1);
  });

  it('a qui no és del grup se li diu de seguida que no té permís', async () => {
    const start = Date.now();
    await expect(phones.f.service.updateTripUserName('t1', 'u-a', 'Intrús')).rejects.toMatchObject({ code: 'permission-denied' });
    expect(Date.now() - start).toBeLessThan(2000);
    expect((await readTrip()).users[0].name).toBe('a');
  });

  it('no diu que ha desat el nom d\'una fitxa que ja no hi és', async () => {
    await expect(phones.a.service.updateTripUserName('t1', 'u-fora', 'Ningú')).rejects.toThrow('ERRORS.USER_NOT_FOUND');
    expect(await read('logs')).toHaveLength(0);
  });
});
