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
} from 'firebase/firestore';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';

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
      batch.set(doc(db, `${path}/logs/l1`), { message: 's\'ha unit al grup com a Pere' });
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
    await assertSucceeds(setDoc(doc(db, `${tripPath('trip_t1')}/logs/l1`), { message: 'hola' }));
    await assertSucceeds(setDoc(doc(db, `${tripPath('trip_t1')}/payments/p1`), { amount: 100 }));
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
      title: 'Intrús', amount: 500, payer: 'u-alice', involved: ['u-alice'],
    }));
  });

  it('un membre pot afegir una despesa', async () => {
    await assertSucceeds(setDoc(doc(collection(asUser('alice'), `${tripPath('trip_t1')}/expenses`)), {
      title: 'Esmorzar', amount: 500, payer: 'u-alice', involved: ['u-alice', 'u-bob'],
    }));
  });

});
