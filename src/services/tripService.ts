// src/services/tripService.ts

import { 
  collection, doc, updateDoc, getDocs, getDocsFromServer, getDoc, setDoc, query, where, arrayUnion,
  FirestoreDataConverter, QueryDocumentSnapshot, SnapshotOptions, UpdateData, runTransaction, writeBatch 
} from 'firebase/firestore'; 
import { User } from 'firebase/auth';
import { db, auth } from '../config/firebase';
import { DB_PATHS, TRIP_DOC_PREFIX } from '../config/dbPaths';
import { Expense, TripData, Settlement, TripUser, LogEntry, Currency, Payment } from '../types';
import { ExpenseSchema, ExpensePartialSchema, HeadcountSchema, TripUserSchema } from '../utils/validation';
import { waitForSync, WriteOutcome } from '../utils/pendingWrites';
import { formatHeadcount, hasStoredEmail, removeStoredEmails } from '../utils/participants';
import { addParticipant, canAddParticipant, getParticipantIds } from '../utils/expenseParticipants';
import { canUnlinkAccount, claimGuest, findUserByAccount, getGuests, isNameTaken, unlinkAccount } from '../utils/guests';

/** Qui diu ser qui s'uneix: un convidat ja apuntat, o algú nou (`null`). */
export interface JoinChoice {
  guestId: string | null;
}

export type JoinResult =
  | { status: 'joined' }
  | { status: 'choose'; tripName: string; guests: TripUser[] };

const tripConverter: FirestoreDataConverter<TripData> = {
  toFirestore: (trip: TripData) => {
    return {
      ...trip,
      logs: trip.logs || [],
      memberUids: trip.memberUids || [],
      ownerId: trip.ownerId || null,
      payments: trip.payments || []
    };
  },
  fromFirestore: (snapshot: QueryDocumentSnapshot, options: SnapshotOptions): TripData => {
    const data = snapshot.data(options);
    return {
      id: snapshot.id.replace(TRIP_DOC_PREFIX, ''), 
      name: data.name || 'Viatge sense nom',
      users: data.users || [],
      expenses: data.expenses || [],
      payments: data.payments || [],
      currency: data.currency || { code: 'EUR', symbol: '€', locale: 'ca-ES', name: 'Euro' } as Currency,
      createdAt: data.createdAt || new Date().toISOString(),
      memberUids: data.memberUids || [],
      ownerId: data.ownerId,
      logs: data.logs || [],
      isDeleted: data.isDeleted || false,
      isSettled: data.isSettled || false
    };
  }
};

const tripsCol = collection(db, DB_PATHS.TRIPS_COLLECTION).withConverter(tripConverter);

const getTripRef = (tripId: string) => {
  if (!tripId) throw new Error("ERRORS.INVALID_TRIP_ID");
  return doc(db, DB_PATHS.getTripDocPath(tripId)).withConverter(tripConverter);
}

const getExpensesCol = (tripId: string) => collection(db, DB_PATHS.getExpensesCollectionPath(tripId));
const getExpenseRef = (tripId: string, expenseId: string) => doc(db, DB_PATHS.getExpenseDocPath(tripId, expenseId));

const getLogsCol = (tripId: string) => collection(db, DB_PATHS.getLogsCollectionPath(tripId));
const getPaymentsCol = (tripId: string) => collection(db, DB_PATHS.getPaymentsCollectionPath(tripId));

const generateId = (): string => crypto.randomUUID();

// Firestore n'admet 500 per transacció.
const MAX_DELETES_PER_TRANSACTION = 450;

const cleanStoredEmails = async (tripId: string): Promise<void> => {
  const tripRef = getTripRef(tripId);
  await runTransaction(db, async (transaction) => {
    const tripSnap = await transaction.get(tripRef);
    if (!tripSnap.exists()) return;
    const { users } = tripSnap.data();
    if (hasStoredEmail(users)) transaction.update(tripRef, { users: removeStoredEmails(users) });
  });
};

const createLogEntry = (message: string, action: LogEntry['action']): LogEntry => {
  const currentUser = auth.currentUser;
  const finalUserName = currentUser?.displayName || 'Algú'; 

  return {
    id: generateId(),
    action,
    message,
    userId: currentUser?.uid || 'anonymous',
    userName: finalUserName,
    timestamp: new Date().toISOString()
  };
};

export const TripService = {
  getTrip: async (tripId: string): Promise<TripData | null> => {
    try {
      const snap = await getDoc(getTripRef(tripId));
      return snap.exists() ? snap.data() : null;
    } catch (error) {
      console.error("Error obtenint el viatge:", error);
      return null;
    }
  },

  getUserTrips: async (uid: string): Promise<TripData[]> => {
    try {
      const q = query(tripsCol, where('memberUids', 'array-contains', uid));
      const snap = await getDocs(q);
      const trips = snap.docs.map(d => d.data());

      // En segon pla i també als arxivats: si falla, es tornarà a provar la pròxima vegada.
      trips.filter(trip => hasStoredEmail(trip.users)).forEach(trip => {
        cleanStoredEmails(trip.id).catch(error => console.warn("No s'ha pogut treure el correu d'un grup antic:", error));
      });

      return trips.filter(trip => !trip.isDeleted);
    } catch (error) {
      console.error("Error obtenint viatges:", error);
      throw new Error("ERRORS.FETCH_TRIPS_FAILED");
    }
  },

  getTripExpenses: async (tripId: string): Promise<Expense[]> => {
    try {
      const snap = await getDocs(getExpensesCol(tripId));
      return snap.docs.map(d => ({ ...d.data(), id: d.id })) as Expense[];
    } catch (error) {
      console.error("Error obtenint despeses:", error);
      throw new Error("ERRORS.FETCH_EXPENSES_FAILED");
    }
  },

  getTripPayments: async (tripId: string): Promise<Payment[]> => {
    try {
      const snap = await getDocs(getPaymentsCol(tripId));
      return snap.docs.map(d => ({ ...d.data(), id: d.id })) as Payment[];
    } catch (error) {
      console.error("Error obtenint pagaments:", error);
      // FASE 1 FIX: Estandardització d'errors com als altres mètodes.
      throw new Error("ERRORS.FETCH_PAYMENTS_FAILED");
    }
  },

  createTrip: async (trip: TripData): Promise<void> => {
    const initialMemberUids = trip.users.filter(u => u.linkedUid).map(u => u.linkedUid as string);
    const tripWithMembers = {
      ...trip,
      memberUids: initialMemberUids,
      ownerId: auth.currentUser?.uid, 
      logs: [],
      payments: [],
      isDeleted: false,
      isSettled: true 
    };
    await setDoc(getTripRef(trip.id), tripWithMembers);
  },

  updateTrip: async (tripId: string, data: Partial<TripData>): Promise<WriteOutcome> => {
    const log = createLogEntry(`ha actualitzat la configuració`, 'settings');
    const batch = writeBatch(db);
    
    batch.update(getTripRef(tripId), data as UpdateData<TripData>);
    batch.set(doc(getLogsCol(tripId), log.id), log);
    
    return waitForSync(batch.commit());
  },

  updateTripSettledState: async (tripId: string, isSettled: boolean): Promise<void> => {
    await updateDoc(getTripRef(tripId), { isSettled });
  },

  // Esborra el grup de debò: Firestore no elimina les subcol·leccions amb el document.
  // Amb transaccions i no amb un batch perquè, sense connexió, falli en lloc de quedar
  // pendent. El document del grup va l'últim: si un de molt gran es quedés a mitges, qui
  // l'ha creat encara hi tindria accés per tornar-ho a provar.
  deleteTrip: async (tripId: string): Promise<void> => {
    const snaps = await Promise.all(
      [getLogsCol(tripId), getPaymentsCol(tripId), getExpensesCol(tripId)].map(col => getDocsFromServer(col))
    );
    const refs = [
      ...snaps.flatMap(snap => snap.docs.map(d => d.ref)),
      doc(db, DB_PATHS.getTripDocPath(tripId))
    ];

    for (let i = 0; i < refs.length; i += MAX_DELETES_PER_TRANSACTION) {
      await runTransaction(db, async (transaction) => {
        refs.slice(i, i + MAX_DELETES_PER_TRANSACTION).forEach(ref => transaction.delete(ref));
      });
    }
  },

  addExpense: async (tripId: string, expense: Omit<Expense, 'id'>): Promise<WriteOutcome> => {
    ExpenseSchema.parse(expense); 
    
    const newExpenseRef = doc(getExpensesCol(tripId)); 
    const formattedAmount = (expense.amount / 100).toFixed(2).replace('.', ',');
    const log = createLogEntry(`ha afegit la despesa "${expense.title}" de ${formattedAmount} €`, 'create');
    
    const batch = writeBatch(db);
    batch.set(newExpenseRef, expense);
    batch.update(getTripRef(tripId), { isSettled: false });
    batch.set(doc(getLogsCol(tripId), log.id), log);
    
    return waitForSync(batch.commit());
  },

  updateExpense: async (tripId: string, expenseId: string, expense: Partial<Expense>): Promise<WriteOutcome> => {
    ExpensePartialSchema.parse(expense);

    let detail = '';
    if (expense.amount) {
        detail = ` (nou import: ${(expense.amount / 100).toFixed(2).replace('.', ',')} €)`;
    }
    const log = createLogEntry(`ha modificat la despesa "${expense.title || 'sense nom'}"${detail}`, 'update');

    const batch = writeBatch(db);
    // FASE 1 FIX: Corregit 'as any' per seguretat de domini i Type Safety complet.
    batch.update(getExpenseRef(tripId, expenseId), expense as UpdateData<Expense>);
    batch.update(getTripRef(tripId), { isSettled: false });
    batch.set(doc(getLogsCol(tripId), log.id), log);

    return waitForSync(batch.commit());
  },

  deleteExpense: async (tripId: string, expenseId: string): Promise<WriteOutcome> => {
    const snap = await getDoc(getExpenseRef(tripId, expenseId));
    let title = 'una despesa';
    let amountDetail = '';
    
    if (snap.exists()) {
        const data = snap.data();
        title = data.title || title;
        if (data.amount) {
            amountDetail = ` de ${(data.amount / 100).toFixed(2).replace('.', ',')} €`;
        }
    }
    
    const log = createLogEntry(`ha eliminat la despesa "${title}"${amountDetail}`, 'delete');

    const batch = writeBatch(db);
    batch.delete(getExpenseRef(tripId, expenseId));
    batch.set(doc(getLogsCol(tripId), log.id), log);
    
    return waitForSync(batch.commit());
  },

  settleDebt: async (tripId: string, settlement: Settlement, method: string): Promise<WriteOutcome> => {
    const payment: Payment = {
      id: generateId(),
      from: settlement.from,
      to: settlement.to,
      amount: settlement.amount,
      date: new Date().toISOString(),
      method: method as Payment['method']
    };

    const getMethodText = (m: string) => {
        switch(m) {
            case 'manual': return 'en efectiu';
            case 'bizum': return 'per Bizum';
            case 'transfer': return 'per transferència bancària';
            case 'card': return 'per altres mitjans';
            default: return `via ${m}`;
        }
    };
    
    const formattedAmount = (settlement.amount / 100).toFixed(2).replace('.', ',');
    const log = createLogEntry(`ha liquidat un deute de ${formattedAmount} € ${getMethodText(method)}`, 'settle');

    const batch = writeBatch(db);
    batch.set(doc(getPaymentsCol(tripId), payment.id), payment);
    batch.set(doc(getLogsCol(tripId), log.id), log);
    
    return waitForSync(batch.commit());
  },

  deletePayment: async (tripId: string, paymentId: string, currentPayments: Payment[]): Promise<WriteOutcome> => {
    const paymentToDelete = currentPayments.find(p => p.id === paymentId);

    let amountDetail = '';
    if (paymentToDelete) {
       amountDetail = ` de ${(paymentToDelete.amount / 100).toFixed(2).replace('.', ',')} €`;
    }

    const log = createLogEntry(`ha anul·lat una liquidació${amountDetail}`, 'delete');

    const batch = writeBatch(db);

    // Els pagaments viuen a la subcol·lecció (vegeu useTripMigration.ts, que buida
    // expressament el camp `payments` del document principal). No el tornem a
    // escriure aquí: fer-ho desfaria aquella neteja a cada liquidació anul·lada.
    batch.delete(doc(getPaymentsCol(tripId), paymentId));

    batch.set(doc(getLogsCol(tripId), log.id), log);

    return waitForSync(batch.commit());
  },

  // Unir-se al grup. Si hi ha convidats sense compte i no s'ha dit qui s'és, no escriu
  // res i retorna la llista perquè la persona triï: si entrés directament com a nova,
  // sortiria duplicada. Transacció perquè dues persones no es quedin la mateixa fitxa.
  joinTrip: async (tripId: string, user: User, choice?: JoinChoice): Promise<JoinResult> => {
    // El codi l'escriu la persona: amb una barra (un enllaç enganxat) no és una ruta vàlida.
    if (tripId.includes('/')) throw new Error("ERRORS.JOIN_INVALID_CODE");
    const tripRef = getTripRef(tripId);

    return runTransaction(db, async (transaction): Promise<JoinResult> => {
      const tripSnap = await transaction.get(tripRef);
      if (!tripSnap.exists()) throw new Error("ERRORS.JOIN_INVALID_CODE");

      const { users, memberUids, isDeleted, name } = tripSnap.data();
      if (isDeleted) throw new Error("ERRORS.JOIN_TRIP_DELETED");

      if (findUserByAccount(users, user.uid)) {
        if (!memberUids?.includes(user.uid)) transaction.update(tripRef, { memberUids: arrayUnion(user.uid) });
        return { status: 'joined' };
      }

      const guests = getGuests(users);
      if (guests.length > 0 && !choice) return { status: 'choose', tripName: name, guests };

      const guestId = choice?.guestId;
      const newUser: TripUser = {
        id: generateId(),
        name: user.displayName || 'Usuari', // Mai el correu: el veuria tot el grup
        linkedUid: user.uid,
        isAuth: true,
        isDeleted: false,
        photoUrl: user.photoURL || null
      };
      const updatedUsers = guestId ? claimGuest(users, guestId, user) : [...users, newUser];
      const guestName = guests.find(g => g.id === guestId)?.name;
      const log = createLogEntry(guestName ? `s'ha unit al grup com a ${guestName}` : `s'ha unit al grup`, 'join');

      transaction.update(tripRef, { users: updatedUsers, memberUids: arrayUnion(user.uid) });
      transaction.set(doc(getLogsCol(tripId), log.id), log);
      return { status: 'joined' };
    });
  },

  // Afegeix algú que encara no té compte. Ja pot sortir a les despeses, i quan entri
  // es quedarà aquesta mateixa fitxa (vegeu `joinTrip`).
  addGuest: async (tripId: string, name: string, headcount: number): Promise<void> => {
    const guest: TripUser = {
      id: generateId(),
      name: TripUserSchema.shape.name.parse(name),
      linkedUid: null,
      isAuth: false,
      isDeleted: false,
      headcount: HeadcountSchema.parse(headcount)
    };
    const tripRef = getTripRef(tripId);

    await runTransaction(db, async (transaction) => {
      const tripSnap = await transaction.get(tripRef);
      if (!tripSnap.exists()) throw new Error("ERRORS.TRIP_NOT_FOUND");
      const { users } = tripSnap.data();
      if (isNameTaken(guest.name, users)) throw new Error("ERRORS.NAME_TAKEN");

      const log = createLogEntry(`ha afegit ${guest.name} com a convidat`, 'settings');
      transaction.update(tripRef, { users: [...users, guest] });
      transaction.set(doc(getLogsCol(tripId), log.id), log);
    });
  },

  updateTripUserName: async (tripId: string, userId: string, newName: string): Promise<void> => {
    if (!tripId) throw new Error("ERRORS.INVALID_TRIP_ID");
    const tripRef = getTripRef(tripId); 
    const tripSnap = await getDoc(tripRef);

    if (!tripSnap.exists()) throw new Error("ERRORS.TRIP_NOT_FOUND");
    const tripData = tripSnap.data(); 

    const updatedUsers = tripData.users.map(u => {
      if (u.id === userId) return { ...u, name: newName, photoUrl: null };
      return u;
    });

    const log = createLogEntry(`ha canviat el nom d'un participant`, 'settings');

    const batch = writeBatch(db);
    batch.update(tripRef, { users: updatedUsers });
    batch.set(doc(getLogsCol(tripId), log.id), log);
    
    await batch.commit();
  },

  // Transacció i no `getDoc` + `writeBatch`: reescrivim tot l'array `users`, i és
  // habitual que diversos membres indiquin quants són mentre d'altres s'hi uneixen.
  // Sense transacció, l'últim a desar esborraria els canvis dels altres.
  updateTripUserHeadcount: async (tripId: string, userId: string, headcount: number): Promise<void> => {
    HeadcountSchema.parse(headcount);
    const tripRef = getTripRef(tripId);

    await runTransaction(db, async (transaction) => {
      const tripSnap = await transaction.get(tripRef);
      if (!tripSnap.exists()) throw new Error("ERRORS.TRIP_NOT_FOUND");

      const { users } = tripSnap.data();
      const target = users.find(u => u.id === userId);
      if (!target) throw new Error("ERRORS.USER_NOT_FOUND");

      const log = createLogEntry(`ha indicat que ${target.name} compta per ${formatHeadcount(headcount)}`, 'settings');

      transaction.update(tripRef, { users: users.map(u => u.id === userId ? { ...u, headcount } : u) });
      transaction.set(doc(getLogsCol(tripId), log.id), log);
    });
  },

  // Inclou un participant a despeses anteriors a la seva arribada. Transacció perquè
  // dues persones poden estar afegint membres diferents a la mateixa despesa alhora:
  // es recalcula sempre sobre la versió actual, no sobre la que hi havia en pantalla.
  addParticipantToExpenses: async (
    tripId: string,
    userId: string,
    decisions: { expenseId: string; include: boolean; roster: string[] }[]
  ): Promise<void> => {
    const tripRef = getTripRef(tripId);

    await runTransaction(db, async (transaction) => {
      const tripSnap = await transaction.get(tripRef);
      if (!tripSnap.exists()) throw new Error("ERRORS.TRIP_NOT_FOUND");

      const { users } = tripSnap.data();
      const target = users.find(u => u.id === userId && !u.isDeleted);
      if (!target) throw new Error("ERRORS.USER_NOT_FOUND");

      const expenseSnaps = await Promise.all(
        decisions.map(({ expenseId }) => transaction.get(getExpenseRef(tripId, expenseId)))
      );

      let addedCount = 0;
      expenseSnaps.forEach((snap, i) => {
        if (!snap.exists()) return;
        const expense = { ...snap.data(), id: snap.id } as Expense;
        const roster = [...new Set([...(expense.roster || []), ...decisions[i].roster, userId])];

        const shouldAdd = decisions[i].include
          && !getParticipantIds(expense, users).has(userId)
          && canAddParticipant(expense, users);
        if (shouldAdd) addedCount++;

        transaction.update(snap.ref, shouldAdd ? { ...addParticipant(expense, target, users), roster } : { roster });
      });

      if (addedCount === 0) return;
      const log = createLogEntry(`ha afegit ${target.name} a ${addedCount === 1 ? '1 despesa' : `${addedCount} despeses`}`, 'update');
      transaction.update(tripRef, { isSettled: false });
      transaction.set(doc(getLogsCol(tripId), log.id), log);
    });
  },

  leaveTrip: async (tripId: string, internalUserId: string): Promise<void> => {
    try {
      const tripRef = getTripRef(tripId);
      const tripSnap = await getDoc(tripRef);
      
      if (!tripSnap.exists()) throw new Error("ERRORS.TRIP_NOT_FOUND");
      
      const tripData = tripSnap.data();
      const currentUser = auth.currentUser;
      
      if (!currentUser) throw new Error("ERRORS.NOT_AUTHENTICATED");

      const log = createLogEntry(`ha abandonat el projecte`, 'settings');

      const updatedUsers = tripData.users.map(u => {
        if (u.id === internalUserId) return { ...u, linkedUid: null, isAuth: false };
        return u;
      });

      const updatedMemberUids = tripData.memberUids?.filter(uid => uid !== currentUser.uid) || [];

      const batch = writeBatch(db);
      batch.update(tripRef, { 
        users: updatedUsers, 
        memberUids: updatedMemberUids
      });
      batch.set(doc(getLogsCol(tripId), log.id), log);
      
      await batch.commit();
    } catch (error: unknown) { 
      console.error("Error en sortir del viatge:", error);
      if (error instanceof Error) throw new Error(error.message); 
      throw new Error("ERRORS.LEAVE_TRIP_FAILED");
    }
  },

  // Expulsa un ALTRE membre del grup (a diferència de `leaveTrip`, que és sempre
  // sobre l'usuari autenticat que executa l'acció). El marquem com a `isDeleted`
  // en lloc de treure'l de `users`: les despeses antigues encara el referencien i
  // sense la seva entrada els balanços deixarien de quadrar.
  removeMember: async (tripId: string, targetUserId: string): Promise<void> => {
    const tripRef = getTripRef(tripId);
    const tripSnap = await getDoc(tripRef);
    if (!tripSnap.exists()) throw new Error("ERRORS.TRIP_NOT_FOUND");

    const tripData = tripSnap.data();
    const target = tripData.users.find(u => u.id === targetUserId);
    if (!target) throw new Error("ERRORS.USER_NOT_FOUND");

    const updatedUsers = tripData.users.map(u =>
      u.id === targetUserId ? { ...u, linkedUid: null, isAuth: false, isDeleted: true } : u
    );
    const updatedMemberUids = target.linkedUid
      ? (tripData.memberUids || []).filter(uid => uid !== target.linkedUid)
      : (tripData.memberUids || []);

    const log = createLogEntry(`ha eliminat a ${target.name} del grup`, 'settings');

    const batch = writeBatch(db);
    batch.update(tripRef, { users: updatedUsers, memberUids: updatedMemberUids });
    batch.set(doc(getLogsCol(tripId), log.id), log);

    await batch.commit();
  },

  // Un membre que havia entrat com a nou es queda la fitxa de convidat que ja tenia.
  claimGuestProfile: async (tripId: string, guestId: string, user: User): Promise<void> => {
    const tripRef = getTripRef(tripId);

    await runTransaction(db, async (transaction) => {
      const tripSnap = await transaction.get(tripRef);
      if (!tripSnap.exists()) throw new Error("ERRORS.TRIP_NOT_FOUND");
      const { users } = tripSnap.data();
      const updatedUsers = claimGuest(users, guestId, user);

      const guestName = users.find(u => u.id === guestId)?.name;
      const log = createLogEntry(`ha indicat que és ${guestName}`, 'join');
      transaction.update(tripRef, { users: updatedUsers, memberUids: arrayUnion(user.uid) });
      transaction.set(doc(getLogsCol(tripId), log.id), log);
    });
  },

  // Desfà una vinculació equivocada: la fitxa torna a ser de convidat, amb les seves
  // despeses, i el compte surt del grup fins que s'hi torni a unir.
  unlinkAccount: async (tripId: string, userId: string): Promise<void> => {
    const tripRef = getTripRef(tripId);

    await runTransaction(db, async (transaction) => {
      const tripSnap = await transaction.get(tripRef);
      if (!tripSnap.exists()) throw new Error("ERRORS.TRIP_NOT_FOUND");
      const trip = tripSnap.data();
      const { users, memberUids = [] } = trip;
      const target = users.find(u => u.id === userId);
      if (!target?.linkedUid) throw new Error("ERRORS.USER_NOT_FOUND");
      if (!canUnlinkAccount(trip, target, auth.currentUser?.uid)) throw new Error("ERRORS.CANNOT_UNLINK_OWNER");

      const log = createLogEntry(`ha desvinculat el compte de ${target.name}`, 'settings');
      transaction.update(tripRef, {
        users: unlinkAccount(users, userId),
        memberUids: memberUids.filter(uid => uid !== target.linkedUid)
      });
      transaction.set(doc(getLogsCol(tripId), log.id), log);
    });
  }
};
