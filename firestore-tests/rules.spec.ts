// firestore-tests/rules.spec.ts
//
// Tests d'integració per a firestore.rules. Necessiten l'emulador de Firestore
// en marxa (per això viuen fora de src/ i no s'executen amb `npm run test`).
//
// Execució: npm run test:rules
// (equival a: firebase emulators:exec --only firestore "vitest run firestore-tests")

import { readFileSync } from 'fs';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  arrayUnion,
  arrayRemove,
  deleteField,
  writeBatch,
  runTransaction,
} from 'firebase/firestore';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { ExpensePartialSchema } from '../src/utils/validation';
import { CATEGORIES } from '../src/utils/constants';

const PROJECT_ID = 'demo-comptes-clars';
const APP_ID = 'comptes-clars-v1';
const tripPath = (tripId: string) => `artifacts/${APP_ID}/public/data/trips/${tripId}`;

const [emuHost, emuPort] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
      host: emuHost,
      port: Number(emuPort),
    },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    // Viatge "normal": Alice n'és propietària i membre; Bob també és membre.
    await setDoc(doc(db, tripPath('trip_t1')), {
      id: 't1',
      name: 'Viatge original',
      ownerId: 'alice',
      memberUids: ['alice', 'bob'],
      users: [
        { id: 'u-alice', name: 'Alice', linkedUid: 'alice' },
        { id: 'u-bob', name: 'Bob', linkedUid: 'bob' },
      ],
      isDeleted: false,
    });
    // Viatge "llegat": anterior al camp ownerId.
    await setDoc(doc(db, tripPath('trip_legacy')), {
      id: 'legacy',
      name: 'Viatge antic',
      memberUids: ['alice', 'bob'],
      users: [
        { id: 'u-alice', name: 'Alice', linkedUid: 'alice' },
        { id: 'u-bob', name: 'Bob', linkedUid: 'bob' },
      ],
    });
    await setDoc(doc(db, `${tripPath('trip_t1')}/expenses/e1`), {
      title: 'Sopar', amount: 1000, payer: 'u-alice', involved: ['u-alice', 'u-bob'],
    });
  });
});

const asUser = (uid: string) => testEnv.authenticatedContext(uid).firestore();
const asAnon = () => testEnv.unauthenticatedContext().firestore();
const seed = (path: string, data: object) =>
  testEnv.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), path), data));

// Les formes que escriu l'app (vegeu tripService.ts).
const expense = (changes: object = {}) => ({
  title: 'Sopar', amount: 1000, payer: 'u-alice', category: 'food', involved: ['u-alice', 'u-bob'],
  date: '2027-01-02', splitType: 'equal', roster: ['u-alice', 'u-bob'], ...changes,
});
const payment = (id: string, changes: object = {}) => ({
  id, from: 'u-bob', to: 'u-alice', amount: 500, date: '2027-01-02T10:00:00.000Z', method: 'bizum', ...changes,
});
const log = (id: string, userId: string, changes: object = {}) => ({
  id, action: 'create', message: 'ha afegit la despesa "Sopar" de 10,00 €', userId, userName: 'Algú',
  timestamp: '2027-01-02T10:00:00.000Z', ...changes,
});

describe('firestore.rules — document del viatge', () => {

  it('BLOQUEJA el segrest total: un no-membre no pot reescriure altres camps encara que s\'afegeixi a memberUids', async () => {
    const db = asUser('mallory');
    await assertFails(updateDoc(doc(db, tripPath('trip_t1')), {
      memberUids: ['mallory'],
      users: [],
      name: 'pwned',
      isDeleted: true,
    }));
  });

  it('BLOQUEJA un intent mixt: memberUids correcte però colant un altre camp (name)', async () => {
    const db = asUser('mallory');
    await assertFails(updateDoc(doc(db, tripPath('trip_t1')), {
      memberUids: arrayUnion('mallory'),
      name: 'sneaky',
    }));
  });

  it('PERMET la unió legítima: un no-membre només toca users/memberUids per afegir-s\'hi', async () => {
    const db = asUser('mallory');
    await assertSucceeds(updateDoc(doc(db, tripPath('trip_t1')), {
      users: arrayUnion({ id: 'u-mallory', name: 'Mallory', linkedUid: 'mallory' }),
      memberUids: arrayUnion('mallory'),
    }));
  });

  it('PERMET la reincorporació per email: memberUids creix però `users` no canvia', async () => {
    // Placeholder ja existent per email (linkedUid coincideix amb qui es
    // reincorpora), tal com fa joinTrip quan `alreadyExists` és cert.
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), tripPath('trip_reentry')), {
        ownerId: 'alice',
        memberUids: ['alice'],
        users: [
          { id: 'u-alice', name: 'Alice', linkedUid: 'alice' },
          { id: 'u-mallory-placeholder', name: 'Mallory', linkedUid: 'mallory' },
        ],
        isDeleted: false,
      });
    });
    await assertSucceeds(updateDoc(doc(asUser('mallory'), tripPath('trip_reentry')), {
      memberUids: arrayUnion('mallory'),
    }));
  });

  it('BLOQUEJA l\'atac: unir-se afegint TAMBÉ l\'uid d\'una víctima a memberUids', async () => {
    const db = asUser('mallory');
    await assertFails(updateDoc(doc(db, tripPath('trip_t1')), {
      users: arrayUnion({ id: 'u-mallory', name: 'Mallory', linkedUid: 'mallory' }),
      memberUids: arrayUnion('mallory', 'victim-uid'),
    }));
  });

  it('BLOQUEJA l\'atac: unir-se injectant una entrada a `users` que NO és la pròpia', async () => {
    const db = asUser('mallory');
    await assertFails(updateDoc(doc(db, tripPath('trip_t1')), {
      users: arrayUnion({ id: 'u-fake', name: 'Algú altre', linkedUid: 'victim-uid' }),
      memberUids: arrayUnion('mallory'),
    }));
  });

  it('BLOQUEJA l\'atac: unir-se mutant una entrada existent de `users` en lloc d\'afegir-ne una de nova', async () => {
    const db = asUser('mallory');
    await assertFails(updateDoc(doc(db, tripPath('trip_t1')), {
      users: [
        { id: 'u-alice', name: 'Alice PWNED', linkedUid: 'alice' },
        { id: 'u-bob', name: 'Bob', linkedUid: 'bob' },
        { id: 'u-mallory', name: 'Mallory', linkedUid: 'mallory' },
      ],
      memberUids: arrayUnion('mallory'),
    }));
  });

  describe('ocupar la fitxa d\'un convidat', () => {
    const alice = { id: 'u-alice', name: 'Alice', linkedUid: 'alice' };
    const pere = { id: 'u-pere', name: 'Pere', linkedUid: null, isAuth: false, isDeleted: false, headcount: 2 };
    const anna = { id: 'u-anna', name: 'Anna' }; // convidada antiga: sense el camp linkedUid
    const expulsat = { id: 'u-ex', name: 'Ex', linkedUid: null, isDeleted: true };
    const path = tripPath('trip_guests');

    beforeEach(async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), path), {
          name: 'Cap d\'any', ownerId: 'alice', memberUids: ['alice'], users: [alice, pere, anna, expulsat], isDeleted: false,
        });
      });
    });

    const claimAs = (uid: string, users: object[], memberUid = uid) =>
      updateDoc(doc(asUser(uid), path), { users, memberUids: arrayUnion(memberUid) });
    const linked = (guest: object, uid: string) => ({ ...guest, linkedUid: uid, isAuth: true, photoUrl: null });

    it('PERMET quedar-se una fitxa lliure amb el compte propi, i registrar-ho a l\'activitat', async () => {
      const db = asUser('mallory');
      const batch = writeBatch(db);
      batch.update(doc(db, path), { users: [alice, linked(pere, 'mallory'), anna, expulsat], memberUids: arrayUnion('mallory') });
      batch.set(doc(db, `${path}/logs/l1`), log('l1', 'mallory', { action: 'join', message: 's\'ha unit al grup com a Pere' }));
      await assertSucceeds(batch.commit());
    });

    it('PERMET quedar-se una fitxa antiga que no té el camp linkedUid', async () => {
      await assertSucceeds(claimAs('mallory', [alice, pere, linked(anna, 'mallory'), expulsat]));
    });

    it('BLOQUEJA prendre la fitxa d\'algú que ja té compte', async () => {
      await assertFails(claimAs('mallory', [linked(alice, 'mallory'), pere, anna, expulsat]));
    });

    it('BLOQUEJA una fitxa que un altre ja ha ocupat abans', async () => {
      await assertSucceeds(claimAs('bob', [alice, linked(pere, 'bob'), anna, expulsat]));
      await assertFails(claimAs('mallory', [alice, linked(pere, 'mallory'), anna, expulsat]));
    });

    it('BLOQUEJA enllaçar la fitxa al compte d\'una altra persona', async () => {
      await assertFails(claimAs('mallory', [alice, linked(pere, 'victim-uid'), anna, expulsat]));
      await assertFails(claimAs('mallory', [alice, linked(pere, 'victim-uid'), anna, expulsat], 'victim-uid'));
    });

    it('BLOQUEJA aprofitar-ho per canviar el nom o les persones de la fitxa', async () => {
      await assertFails(claimAs('mallory', [alice, { ...linked(pere, 'mallory'), name: 'Un altre' }, anna, expulsat]));
      await assertFails(claimAs('mallory', [alice, { ...linked(pere, 'mallory'), headcount: 1 }, anna, expulsat]));
      await assertFails(claimAs('mallory', [alice, { ...linked(pere, 'mallory'), id: 'u-nou' }, anna, expulsat]));
    });

    it('BLOQUEJA ocupar dues fitxes alhora o tocar-ne una altra de pas', async () => {
      await assertFails(claimAs('mallory', [alice, linked(pere, 'mallory'), linked(anna, 'mallory'), expulsat]));
      await assertFails(claimAs('mallory', [{ ...alice, name: 'PWNED' }, linked(pere, 'mallory'), anna, expulsat]));
      await assertFails(claimAs('mallory', [linked(pere, 'mallory'), anna, expulsat]));
    });

    it('BLOQUEJA tornar a entrar amb la fitxa d\'algú eliminat del grup', async () => {
      await assertFails(claimAs('mallory', [alice, pere, anna, linked(expulsat, 'mallory')]));
      await assertFails(claimAs('mallory', [alice, pere, anna, { ...linked(expulsat, 'mallory'), isDeleted: false }]));
    });

    it('BLOQUEJA colar un altre camp del grup mentre s\'ocupa la fitxa', async () => {
      await assertFails(updateDoc(doc(asUser('mallory'), path), {
        users: [alice, linked(pere, 'mallory'), anna, expulsat], memberUids: arrayUnion('mallory'), ownerId: 'mallory',
      }));
    });

    it('PERMET que un membre afegeixi un convidat i en desvinculi un compte', async () => {
      const db = asUser('alice');
      await assertSucceeds(updateDoc(doc(db, path), { users: arrayUnion({ id: 'u-nou', name: 'Nou', linkedUid: null }) }));
      await assertSucceeds(claimAs('bob', [alice, linked(pere, 'bob'), anna, expulsat, { id: 'u-nou', name: 'Nou', linkedUid: null }]));
      await assertSucceeds(updateDoc(doc(db, path), { users: [alice, pere, anna, expulsat], memberUids: ['alice'] }));
      await assertFails(getDoc(doc(asUser('bob'), `${path}/expenses/e1`)));
    });
  });

  it('PERMET que un membre existent editi qualsevol altre camp (configuració normal)', async () => {
    const db = asUser('alice');
    await assertSucceeds(updateDoc(doc(db, tripPath('trip_t1')), {
      name: 'Nom nou',
      isSettled: true,
    }));
  });

  it('BLOQUEJA que un membre que NO és propietari esborri el viatge', async () => {
    const db = asUser('bob');
    await assertFails(deleteDoc(doc(db, tripPath('trip_t1'))));
  });

  it('PERMET que el propietari esborri el viatge', async () => {
    const db = asUser('alice');
    await assertSucceeds(deleteDoc(doc(db, tripPath('trip_t1'))));
  });

  it('PERMET que el propietari esborri el viatge i totes les subcol·leccions d\'un sol cop', async () => {
    const db = asUser('alice');
    await assertSucceeds(setDoc(doc(db, `${tripPath('trip_t1')}/logs/l1`), log('l1', 'alice')));
    await assertSucceeds(setDoc(doc(db, `${tripPath('trip_t1')}/payments/p1`), payment('p1')));
    const batch = writeBatch(db);
    ['logs/l1', 'payments/p1', 'expenses/e1'].forEach(path => batch.delete(doc(db, `${tripPath('trip_t1')}/${path}`)));
    batch.delete(doc(db, tripPath('trip_t1')));
    await assertSucceeds(batch.commit());
  });

  describe('propietat del viatge', () => {
    it('BLOQUEJA que un membre es faci propietari o deixi el viatge sense', async () => {
      const trip = doc(asUser('bob'), tripPath('trip_t1'));
      await assertFails(updateDoc(trip, { ownerId: 'bob' }));
      await assertFails(updateDoc(trip, { ownerId: deleteField() }));
      await assertFails(updateDoc(trip, { ownerId: null }));
    });

    it('PERMET que el propietari ho traspassi a un membre, però no a algú de fora', async () => {
      const trip = doc(asUser('alice'), tripPath('trip_t1'));
      await assertFails(updateDoc(trip, { ownerId: 'mallory' }));
      await assertSucceeds(updateDoc(trip, { ownerId: 'bob', memberUids: arrayRemove('alice') }));
      await assertSucceeds(deleteDoc(doc(asUser('bob'), tripPath('trip_t1'))));
    });

    it('PERMET que qualsevol membre, propietari o no, surti del viatge', async () => {
      await assertSucceeds(updateDoc(doc(asUser('bob'), tripPath('trip_t1')), { memberUids: arrayRemove('bob') }));
      await assertSucceeds(updateDoc(doc(asUser('alice'), tripPath('trip_t1')), { memberUids: arrayRemove('alice') }));
    });

    it('viatges antics sense ownerId: BLOQUEJA que el segon membre es posi al davant', async () => {
      const trip = doc(asUser('bob'), tripPath('trip_legacy'));
      await assertFails(updateDoc(trip, { ownerId: 'bob' }));
      await assertFails(updateDoc(trip, { memberUids: ['bob', 'alice'] }));
      await assertFails(updateDoc(trip, { memberUids: arrayRemove('alice') }));
    });

    it('viatges antics sense ownerId: BLOQUEJA que qui s\'uneix es posi al davant', async () => {
      const trip = doc(asUser('mallory'), tripPath('trip_legacy'));
      const users = arrayUnion({ id: 'u-mallory', name: 'Mallory', linkedUid: 'mallory' });
      await assertFails(updateDoc(trip, { users, memberUids: ['mallory', 'alice', 'bob'] }));
      await assertSucceeds(updateDoc(trip, { users, memberUids: arrayUnion('mallory') }));
    });

    it('viatges antics sense ownerId: la resta de canvis i les sortides continuen funcionant', async () => {
      const trip = doc(asUser('bob'), tripPath('trip_legacy'));
      await assertSucceeds(updateDoc(trip, { name: 'Nom nou' }));
      await assertSucceeds(updateDoc(trip, { memberUids: arrayRemove('bob') }));
      await assertSucceeds(updateDoc(doc(asUser('alice'), tripPath('trip_legacy')), { memberUids: arrayRemove('alice') }));
    });
  });

  it('viatges antics sense ownerId: el primer de memberUids fa de propietari', async () => {
    await assertSucceeds(deleteDoc(doc(asUser('alice'), tripPath('trip_legacy'))));
  });

  it('viatges antics sense ownerId: el segon membre NO pot esborrar', async () => {
    await assertFails(deleteDoc(doc(asUser('bob'), tripPath('trip_legacy'))));
  });

  it('un no-membre no pot esborrar ni actualitzar sense unir-se', async () => {
    const db = asUser('mallory');
    await assertFails(deleteDoc(doc(db, tripPath('trip_t1'))));
  });

  it('un usuari no autenticat no pot llegir ni escriure', async () => {
    const db = asAnon();
    await assertFails(getDoc(doc(db, tripPath('trip_t1'))));
    await assertFails(updateDoc(doc(db, tripPath('trip_t1')), { name: 'x' }));
  });

  it('un no-membre SÍ pot fer `get` per ID (necessari per unir-se via enllaç/codi)', async () => {
    await assertSucceeds(getDoc(doc(asUser('mallory'), tripPath('trip_t1'))));
  });

  it('BLOQUEJA llistar TOTS els viatges sense filtrar per `memberUids` propi (l\'enumeració real)', async () => {
    const db = asUser('mallory');
    await assertFails(getDocs(collection(db, `artifacts/${APP_ID}/public/data/trips`)));
  });

  it('BLOQUEJA llistar filtrant per l\'uid d\'ALTRI (no es pot fer "list" amb un uid que no és el propi)', async () => {
    const db = asUser('mallory');
    const q = query(
      collection(db, `artifacts/${APP_ID}/public/data/trips`),
      where('memberUids', 'array-contains', 'alice')
    );
    await assertFails(getDocs(q));
  });

  it('PERMET llistar només ELS PROPIS viatges (mateixa query que TripService.getUserTrips)', async () => {
    const db = asUser('alice');
    const q = query(
      collection(db, `artifacts/${APP_ID}/public/data/trips`),
      where('memberUids', 'array-contains', 'alice')
    );
    const snap = await assertSucceeds(getDocs(q));
    expect(snap.docs.map(d => d.id).sort()).toEqual(['trip_legacy', 'trip_t1']);
  });

});

describe('firestore.rules — subcol·leccions (expenses/payments/logs)', () => {

  it('un membre pot llegir les despeses', async () => {
    await assertSucceeds(getDoc(doc(asUser('bob'), `${tripPath('trip_t1')}/expenses/e1`)));
  });

  it('un no-membre NO pot llegir les despeses', async () => {
    await assertFails(getDoc(doc(asUser('mallory'), `${tripPath('trip_t1')}/expenses/e1`)));
  });

  it('un no-membre NO pot escriure despeses', async () => {
    await assertFails(setDoc(doc(collection(asUser('mallory'), `${tripPath('trip_t1')}/expenses`)), {
      ...expense({ title: 'Intrús' }),
    }));
  });

  const trip = tripPath('trip_t1');
  const ref = (uid: string, path: string) => doc(asUser(uid), `${trip}/${path}`);
  const uuids = (count: number) => Array.from({ length: count }, () => crypto.randomUUID());

  describe('despeses noves', () => {
    const create = (changes: object) => setDoc(doc(collection(asUser('bob'), `${trip}/expenses`)), expense(changes));

    it('PERMET les formes que escriu l\'app', async () => {
      await assertSucceeds(create({}));
      await assertSucceeds(create({ splitType: 'exact', splitDetails: { 'u-alice': 999, 'u-bob': 1 } }));
      await assertSucceeds(create({ splitType: 'shares', splitDetails: { 'u-alice': 150, 'u-bob': 0 } }));
      await assertSucceeds(create({ splitDetails: {} }));
      await assertSucceeds(create({ category: 'transfer', title: 'Transferència', involved: ['u-bob'] }));
      await assertSucceeds(create({ date: new Date().toISOString() }));
    });

    it('PERMET qualsevol categoria de l\'app', async () => {
      for (const { id } of CATEGORIES) await assertSucceeds(create({ category: id }));
    });

    it('PERMET el títol i l\'import màxims del formulari, i un grup enorme', async () => {
      const ids = uuids(500);
      await assertSucceeds(create({
        title: '👨‍👩‍👧'.repeat(6), amount: Number.MAX_SAFE_INTEGER, involved: ids, roster: ids,
        splitType: 'shares', splitDetails: Object.fromEntries(ids.map((id, i) => [id, i])),
      }));
      await assertSucceeds(create({ title: 'ç'.repeat(200), amount: 1, splitType: 'exact', splitDetails: { 'u-bob': Number.MAX_SAFE_INTEGER } }));
    });

    it.each([0, -1, 10.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '1000', null, [1000]])(
      'BLOQUEJA l\'import %s', async (amount) => { await assertFails(create({ amount })); }
    );

    it.each([
      ['negatives', { 'u-alice': 100000, 'u-bob': -100000 }],
      ['amb decimals', { 'u-alice': 0.5 }],
      ['massa grans', { 'u-alice': 1e17 }],
      ['en text', { 'u-alice': '5' }],
      ['en text, imitant-ne dues', { 'u-alice': '5,6', 'u-bob': 7 }],
      ['nul·les', { 'u-alice': null }],
      ['que són objectes', { 'u-alice': { a: 1 } }],
      ['en una llista', [1, 2]],
      ['de massa gent', Object.fromEntries(Array.from({ length: 501 }, (_, i) => [`u${i}`, 1]))],
    ])('BLOQUEJA parts %s', async (_, splitDetails) => {
      await assertFails(create({ splitType: 'exact', splitDetails }));
    });

    it.each([
      ['títol buit', { title: '' }], ['títol que no és text', { title: { a: 1 } }], ['títol massa llarg', { title: 'x'.repeat(201) }],
      ['pagador buit', { payer: '' }], ['pagador que no és text', { payer: 5 }],
      ['categoria que no és text', { category: 5 }],
      ['ningú a la despesa', { involved: [] }], ['participants en text', { involved: 'u-alice' }],
      ['participants que no són text', { involved: ['u-alice', 5] }], ['participants que són objectes', { involved: [{ a: 1 }] }],
      ['massa participants', { involved: Array.from({ length: 501 }, (_, i) => `u${i}`) }],
      ['roster que no és una llista', { roster: 'u-alice' }], ['roster massa llarg', { roster: Array.from({ length: 501 }, (_, i) => `u${i}`) }],
      ['data inventada', { date: 'ahir' }], ['data que no és text', { date: 20270102 }],
      ['tipus de repartiment desconegut', { splitType: 'percent' }],
      ['camp inventat', { hack: true }], ['id que en suplanta una altra', { id: 'e1' }],
    ])('BLOQUEJA: %s', async (_, changes) => { await assertFails(create(changes)); });

    it.each(['title', 'amount', 'payer', 'category', 'involved', 'date'])('BLOQUEJA una despesa sense `%s`', async (field) => {
      const incomplete: Record<string, unknown> = expense();
      delete incomplete[field];
      await assertFails(setDoc(ref('bob', 'expenses/nova'), incomplete));
    });

    // Si falla en afegir un camp a l'app: posa'l també a `isValidExpense`, i desplega
    // les regles abans de publicar l'app. Si no, es rebutjarien totes les despeses.
    it('els camps de l\'esquema de l\'app i els de les regles són els mateixos', async () => {
      const notWrittenAnymore = ['receiptUrl', 'originalAmount', 'originalCurrency', 'exchangeRate'];
      const known = Object.keys(expense({ splitDetails: {} }));
      expect(Object.keys(ExpensePartialSchema.shape).sort()).toEqual([...known, ...notWrittenAnymore].sort());
      for (const field of notWrittenAnymore) await assertFails(create({ [field]: 1 }));
    });
  });

  describe('editar despeses', () => {
    const edit = (changes: object) => updateDoc(ref('bob', 'expenses/e1'), changes);
    beforeEach(() => seed(`${trip}/expenses/e1`, expense()));

    it('PERMET edicions completes i parcials', async () => {
      await assertSucceeds(edit(expense({ title: 'Dinar', amount: 2000, splitType: 'exact', splitDetails: { 'u-bob': 2000 } })));
      await assertSucceeds(edit({ amount: 1 }));
      await assertSucceeds(edit({ roster: ['u-alice', 'u-bob', 'u-carla'] }));
      await assertSucceeds(edit({ involved: ['u-bob'], splitType: 'equal' }));
    });

    it.each([
      ['import negatiu', { amount: -1000 }], ['import amb decimals', { amount: 10.5 }],
      ['part negativa', { splitDetails: { 'u-alice': 2000, 'u-bob': -1000 } }],
      ['sense participants', { involved: [] }], ['camp inventat', { hack: true }], ['id', { id: 'altra' }],
      ['treure l\'import', { amount: deleteField() }], ['treure els participants', { involved: deleteField() }],
      ['un camp bo i un de dolent', { title: 'Dinar', amount: '20' }],
    ])('BLOQUEJA: %s', async (_, changes) => { await assertFails(edit(changes)); });

    it('BLOQUEJA substituir-la sencera per una d\'incompleta', async () => {
      await assertFails(setDoc(ref('bob', 'expenses/e1'), { title: 'Sopar' }));
    });

    it('un no-membre NO la pot editar ni esborrar', async () => {
      await assertFails(updateDoc(ref('mallory', 'expenses/e1'), { amount: 1 }));
      await assertFails(deleteDoc(ref('mallory', 'expenses/e1')));
    });
  });

  describe('despeses antigues', () => {
    // Tot el que pot haver quedat de les primeres versions, junt.
    const old = {
      id: 1767350000000, title: 'x'.repeat(900), amount: 1000.5, payer: 'Pere, de Vic', involved: ['Pere, de Vic', 'u-alice'],
      date: 'ahir', splitType: 'shares', splitDetails: { 'Pere, de Vic': 1.5, 'u-alice': 1 }, receiptUrl: null, exchangeRate: 1.1,
    };
    const edit = (changes: object) => updateDoc(ref('bob', 'expenses/antiga'), changes);
    beforeEach(() => seed(`${trip}/expenses/antiga`, old));

    it('PERMET editar-les des del formulari', async () => { await assertSucceeds(edit(expense())); });
    it('PERMET canviar-ne un sol camp sense arreglar la resta', async () => { await assertSucceeds(edit({ title: 'Nou' })); });
    it('PERMET afegir-hi algú conservant els noms i les parts que ja hi havia', async () => {
      await assertSucceeds(edit({ roster: ['u-alice', 'u-bob'] }));
      await assertSucceeds(edit({
        involved: [...old.involved, 'u-bob'], splitType: 'shares',
        splitDetails: { ...old.splitDetails, 'u-bob': 100 }, roster: ['u-alice', 'u-bob', 'u-carla'],
      }));
    });
    it('PERMET esborrar-les', async () => { await assertSucceeds(deleteDoc(ref('bob', 'expenses/antiga'))); });

    it('PERMET editar-ne una que només té els camps mínims, sense categoria ni data', async () => {
      await seed(`${trip}/expenses/minima`, { title: 'Pagament deute', amount: 500, payer: 'Pere', involved: [] });
      await assertSucceeds(updateDoc(ref('bob', 'expenses/minima'), { involved: ['u-alice'], splitType: 'equal', roster: ['u-alice'] }));
    });

    it('BLOQUEJA aprofitar-ho per colar-hi valors dolents nous', async () => {
      await assertFails(edit({ amount: 2000.5 }));
      await assertFails(edit({ splitDetails: { ...old.splitDetails, 'u-bob': -100 } }));
      await assertFails(edit({ involved: [...old.involved, 5] }));
      await assertFails(edit({ exchangeRate: 2 }));
    });
  });

  describe('pagaments', () => {
    it('PERMET crear-los, tornar-los a enviar iguals i anul·lar-los', async () => {
      await assertSucceeds(setDoc(ref('bob', 'payments/p1'), payment('p1')));
      await assertSucceeds(setDoc(ref('alice', 'payments/p1'), payment('p1')));
      await assertSucceeds(deleteDoc(ref('alice', 'payments/p1')));
    });

    it('PERMET anul·lar-ne un d\'antic amb dades que avui no acceptaríem', async () => {
      await seed(`${trip}/payments/antic`, { from: 'Pere', amount: 10.5 });
      await assertSucceeds(deleteDoc(ref('bob', 'payments/antic')));
    });

    it('BLOQUEJA editar-los', async () => {
      await seed(`${trip}/payments/p1`, payment('p1'));
      await assertFails(updateDoc(ref('bob', 'payments/p1'), { amount: 1 }));
      await assertFails(setDoc(ref('bob', 'payments/p1'), payment('p1', { to: 'u-carla' })));
    });

    it.each([
      ['import negatiu', { amount: -500 }], ['import zero', { amount: 0 }], ['import amb decimals', { amount: 0.5 }], ['import en text', { amount: '500' }],
      ['id d\'un altre pagament', { id: 'p-real' }], ['qui paga, buit', { from: '' }], ['qui cobra, que no és text', { to: 5 }],
      ['data inventada', { date: 'ahir' }], ['mètode que no és text', { method: null }], ['camp inventat', { hack: true }],
    ])('BLOQUEJA: %s', async (_, changes) => {
      await assertFails(setDoc(ref('bob', 'payments/p1'), payment('p1', changes)));
    });

    it('BLOQUEJA un pagament incomplet o d\'un no-membre', async () => {
      await assertFails(setDoc(ref('bob', 'payments/p1'), { id: 'p1', amount: 500 }));
      await assertFails(setDoc(ref('mallory', 'payments/p1'), payment('p1')));
    });
  });

  describe('activitat', () => {
    it('PERMET escriure-hi en nom propi, també amb el títol d\'una despesa antiga', async () => {
      await assertSucceeds(setDoc(ref('bob', 'logs/l1'), log('l1', 'bob')));
      await assertSucceeds(setDoc(ref('bob', 'logs/l2'), log('l2', 'bob', { message: 'x'.repeat(2000) })));
    });

    it('BLOQUEJA fer-se passar per un altre membre', async () => {
      await assertFails(setDoc(ref('bob', 'logs/l1'), log('l1', 'alice')));
      await assertFails(setDoc(ref('bob', 'logs/l1'), log('l1', 'anonymous', { userName: 'Alice' })));
    });

    it.each([
      ['id que no és el seu', { id: 'altre' }], ['missatge que no és text', { message: { a: 1 } }], ['missatge massa llarg', { message: 'x'.repeat(2001) }],
      ['nom que no és text', { userName: null }], ['data que no és text', { timestamp: 5 }], ['data que no s\'entén', { timestamp: 'zzz' }],
      ['acció buida', { action: '' }], ['camp inventat', { hack: true }],
    ])('BLOQUEJA: %s', async (_, changes) => {
      await assertFails(setDoc(ref('bob', 'logs/l1'), log('l1', 'bob', changes)));
    });

    it('BLOQUEJA editar-la, encara que sigui pròpia o s\'és el propietari', async () => {
      await seed(`${trip}/logs/l1`, log('l1', 'bob'));
      await assertFails(updateDoc(ref('bob', 'logs/l1'), { message: 'res' }));
      await assertFails(updateDoc(ref('alice', 'logs/l1'), { message: 'res' }));
    });

    it('només la pot esborrar el propietari, també als grups sense ownerId', async () => {
      await seed(`${trip}/logs/l1`, log('l1', 'bob'));
      await seed(`${tripPath('trip_legacy')}/logs/l1`, log('l1', 'bob'));
      await assertFails(deleteDoc(ref('bob', 'logs/l1')));
      await assertFails(deleteDoc(doc(asUser('bob'), `${tripPath('trip_legacy')}/logs/l1`)));
      await assertSucceeds(deleteDoc(ref('alice', 'logs/l1')));
      await assertSucceeds(deleteDoc(doc(asUser('alice'), `${tripPath('trip_legacy')}/logs/l1`)));
    });
  });

  describe('pagaments i activitat dins del document d\'un grup antic', () => {
    const path = tripPath('trip_old_lists');
    const old = {
      name: 'Antic', ownerId: 'alice', memberUids: ['alice', 'bob'], users: [],
      payments: [payment('p1'), payment('p2')], logs: [log('l1', 'alice'), log('l2', 'carla')],
    };
    beforeEach(() => seed(path, old));

    // El mateix lot que useTripMigration.ts.
    const migrate = (uid: string, logs: { id: string }[] = old.logs) => {
      const db = asUser(uid);
      const batch = writeBatch(db);
      logs.forEach(entry => batch.set(doc(db, `${path}/logs/${entry.id}`), entry));
      old.payments.forEach(entry => batch.set(doc(db, `${path}/payments/${entry.id}`), entry));
      batch.update(doc(db, path), { logs: deleteField(), payments: deleteField() });
      return batch.commit();
    };

    it('PERMET moure-ho a les subcol·leccions, encara que l\'activitat sigui d\'altres', async () => {
      await assertSucceeds(migrate('bob'));
    });

    it('BLOQUEJA canviar l\'activitat d\'un altre mentre es mou', async () => {
      await assertFails(migrate('bob', [old.logs[0], log('l2', 'carla', { message: 'una altra cosa' })]));
    });

    it('BLOQUEJA afegir-hi o canviar-hi res, que l\'app ho sumaria als saldos', async () => {
      const ref = doc(asUser('bob'), path);
      await assertFails(updateDoc(ref, { payments: arrayUnion(payment('fals')) }));
      await assertFails(updateDoc(ref, { payments: [payment('p1', { amount: 999999 }), payment('p2')] }));
      await assertFails(updateDoc(ref, { logs: arrayUnion(log('fals', 'alice')) }));
      await assertFails(updateDoc(doc(asUser('bob'), trip), { payments: [payment('fals')] }));
      await assertFails(updateDoc(doc(asUser('alice'), trip), { payments: [payment('fals')] }));
    });

    it('PERMET la resta de canvis del grup sense tocar les llistes, també si són buides o nul·les', async () => {
      await assertSucceeds(updateDoc(doc(asUser('bob'), path), { name: 'Nom nou' }));
      await seed(tripPath('trip_empty_lists'), { ...old, payments: [], logs: null });
      await assertSucceeds(updateDoc(doc(asUser('bob'), tripPath('trip_empty_lists')), { name: 'Nom nou', isSettled: false }));
    });
  });

  it('PERMET lots grans: moltes despeses alhora, i eliminar un grup amb molta activitat', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      for (const [name, data] of [['expenses', expense()], ['logs', log('x', 'bob')]] as const) {
        const batch = writeBatch(db);
        for (let i = 0; i < 440; i++) batch.set(doc(db, `${trip}/${name}/m${i}`), data);
        await batch.commit();
      }
    });
    const db = asUser('alice');
    await assertSucceeds(runTransaction(db, async (transaction) => {
      for (let i = 0; i < 440; i++) {
        transaction.update(doc(db, `${trip}/expenses/m${i}`), {
          involved: ['u-alice', 'u-bob', 'u-carla'], splitType: 'shares',
          splitDetails: { 'u-alice': 100, 'u-bob': 200, 'u-carla': 300 }, roster: ['u-alice', 'u-bob', 'u-carla'],
        });
      }
    }));
    await assertSucceeds(runTransaction(db, async (transaction) => {
      for (let i = 0; i < 440; i++) transaction.delete(doc(db, `${trip}/logs/m${i}`));
      transaction.delete(doc(db, trip));
    }));
  }, 30000);

});
