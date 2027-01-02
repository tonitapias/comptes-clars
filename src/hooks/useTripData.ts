// src/hooks/useTripData.ts
import { useReducer, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { doc, collection, onSnapshot, FirestoreError, query, orderBy, limit, QueryDocumentSnapshot } from 'firebase/firestore'; 
import { db } from '../config/firebase';
import { DB_PATHS } from '../config/dbPaths';
import { TripData, Expense, Payment, LogEntry } from '../types';
import { getPendingIds } from '../utils/pendingWrites';
import { toExpenseCategory } from '../utils/categories';

const deduplicate = <T extends { id: string }>(arr1: T[], arr2: T[]): T[] => {
  const map = new Map<string, T>();
  [...arr1, ...arr2].forEach(item => {
    if (item?.id) map.set(item.id, item);
  });
  return Array.from(map.values());
};

const sortLogsDesc = (a: LogEntry, b: LogEntry) => b.timestamp.localeCompare(a.timestamp);

const subscribeToOnlineStatus = (callback: () => void) => {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
};

/**
 * Escolta una col·lecció sabent també quins documents encara no ha confirmat el
 * servidor. Quan només canvia això, no es tornen a emetre les dades: refaria tots
 * els càlculs i tornaria la llista al principi a cada confirmació.
 */
const subscribeWithPending = (
  path: string,
  onData: (docs: QueryDocumentSnapshot[]) => void,
  onPending: (docs: QueryDocumentSnapshot[]) => void,
  onError: (error: FirestoreError) => void
) => {
  let isFirst = true;
  return onSnapshot(collection(db, path), { includeMetadataChanges: true }, (snapshot) => {
    onPending(snapshot.docs);
    if (isFirst || snapshot.docChanges().length > 0) onData(snapshot.docs);
    isFirst = false;
  }, onError);
};

// --- 1. DEFINICIÓ DE L'ESTAT ---
interface TripDataState {
  rawTripData: TripData | null;
  expenses: Expense[];
  subPayments: Payment[];
  subLogs: LogEntry[];
  pendingExpenseIds: ReadonlySet<string>;
  pendingPaymentIds: ReadonlySet<string>;
  error: string | null;
  isTripConfirmed: boolean; // El document del grup ve del servidor, no de la còpia local
  accessDenied: boolean; // El servidor no deixa llegir les despeses: no s'és membre
  loadStatus: {
    trip: boolean;
    expenses: boolean;
    payments: boolean;
  };
}

const initialState: TripDataState = {
  rawTripData: null,
  expenses: [],
  subPayments: [],
  subLogs: [],
  pendingExpenseIds: new Set(),
  pendingPaymentIds: new Set(),
  error: null,
  isTripConfirmed: false,
  accessDenied: false,
  loadStatus: { trip: false, expenses: false, payments: false }
};

// --- 2. DEFINICIÓ DE LES ACCIONS ---
type TripDataAction =
  | { type: 'CLEAR' }
  | { type: 'INIT_FETCH' }
  | { type: 'TRIP_SUCCESS'; payload: TripData | null; isConfirmed: boolean }
  | { type: 'TRIP_ERROR'; payload: string }
  | { type: 'ACCESS_DENIED' }
  | { type: 'ACCESS_RETRY' }
  | { type: 'EXPENSES_SUCCESS'; payload: Expense[] }
  | { type: 'PAYMENTS_SUCCESS'; payload: Payment[] }
  | { type: 'PENDING_CHANGED'; key: 'pendingExpenseIds' | 'pendingPaymentIds'; docs: QueryDocumentSnapshot[] }
  | { type: 'LOGS_SUCCESS'; payload: LogEntry[] };

// --- 3. EL REDUCER (Lògica pura i predictible) ---
function tripDataReducer(state: TripDataState, action: TripDataAction): TripDataState {
  switch (action.type) {
    case 'CLEAR':
      return { ...initialState, loadStatus: { trip: true, expenses: true, payments: true } };
    case 'INIT_FETCH':
      return { ...initialState };
    case 'TRIP_SUCCESS':
      return {
        ...state,
        rawTripData: action.payload,
        isTripConfirmed: action.isConfirmed,
        error: null,
        loadStatus: { ...state.loadStatus, trip: true }
      };
    case 'TRIP_ERROR':
      return {
        ...state,
        error: action.payload,
        loadStatus: { ...state.loadStatus, trip: true }
      };
    case 'ACCESS_DENIED':
      return { ...state, accessDenied: true };
    case 'ACCESS_RETRY':
      return { ...state, accessDenied: false, loadStatus: { ...state.loadStatus, expenses: false, payments: false } };
    case 'EXPENSES_SUCCESS':
      return {
        ...state,
        expenses: action.payload,
        loadStatus: { ...state.loadStatus, expenses: true }
      };
    case 'PAYMENTS_SUCCESS':
      return {
        ...state,
        subPayments: action.payload,
        loadStatus: { ...state.loadStatus, payments: true }
      };
    case 'PENDING_CHANGED': {
      const ids = getPendingIds(action.docs, state[action.key]);
      return ids === state[action.key] ? state : { ...state, [action.key]: ids };
    }
    case 'LOGS_SUCCESS':
      return {
        ...state,
        subLogs: action.payload
      };
    default:
      return state;
  }
}

// --- 4. EL HOOK ---
export function useTripData(tripId: string | undefined, uid: string | undefined) {
  const [state, dispatch] = useReducer(tripDataReducer, initialState);
  const [subscriptionAttempt, setSubscriptionAttempt] = useState(0);

  const isOffline = useSyncExternalStore(
    subscribeToOnlineStatus,
    () => !navigator.onLine,
    () => false 
  );

  useEffect(() => {
    if (!tripId) {
      dispatch({ type: 'CLEAR' });
      return;
    }

    dispatch({ type: 'INIT_FETCH' });

    const unsubTrip = onSnapshot(doc(db, DB_PATHS.getTripDocPath(tripId)), 
      (docSnap) => {
        const { fromCache, hasPendingWrites } = docSnap.metadata;
        dispatch({
          type: 'TRIP_SUCCESS',
          payload: docSnap.exists() ? (docSnap.data() as TripData) : null,
          isConfirmed: !fromCache && !hasPendingWrites
        });
      }, 
      (err: FirestoreError) => {
        dispatch({ 
          type: 'TRIP_ERROR', 
          payload: err?.code === 'permission-denied' ? "⛔ Accés denegat." : "Error carregant el grup." 
        });
      }
    );

    return unsubTrip;
  }, [tripId]);

  useEffect(() => {
    if (!tripId) return;

    const handleError = (error: FirestoreError) => {
      console.error('Error escoltant les dades del grup:', error);
      if (error.code === 'permission-denied') dispatch({ type: 'ACCESS_DENIED' });
    };

    const unsubExpenses = subscribeWithPending(DB_PATHS.getExpensesCollectionPath(tripId),
      (docs) => {
        const data = docs.map(doc => {
          const expense = doc.data();
          return { id: doc.id, ...expense, category: toExpenseCategory(expense.category) };
        }) as Expense[];
        dispatch({ type: 'EXPENSES_SUCCESS', payload: data });
      },
      (docs) => dispatch({ type: 'PENDING_CHANGED', key: 'pendingExpenseIds', docs }),
      handleError
    );

    const unsubPayments = subscribeWithPending(DB_PATHS.getPaymentsCollectionPath(tripId),
      (docs) => {
        const data = docs.map(doc => ({ id: doc.id, ...doc.data() })) as Payment[];
        dispatch({ type: 'PAYMENTS_SUCCESS', payload: data });
      },
      (docs) => dispatch({ type: 'PENDING_CHANGED', key: 'pendingPaymentIds', docs }),
      handleError
    );

    // [FASE 2 FIX]: Optimitització crítica de lectures. Només ens subscrivim als últims 50 logs.
    const logsQuery = query(
      collection(db, DB_PATHS.getLogsCollectionPath(tripId)),
      orderBy('timestamp', 'desc'),
      limit(50)
    );

    const unsubLogs = onSnapshot(logsQuery, 
      (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as LogEntry[];
        dispatch({ type: 'LOGS_SUCCESS', payload: data });
      },
      handleError
    );

    return () => {
      unsubExpenses(); unsubPayments(); unsubLogs();
    };
  }, [tripId, subscriptionAttempt]);

  const isMember = !!uid && !!state.rawTripData?.memberUids?.includes(uid);
  // Amb la còpia local no n'hi ha prou: podria ser anterior a la unió d'aquest usuari.
  const needsToJoin = !!uid && !!state.rawTripData && !isMember && (state.accessDenied || state.isTripConfirmed);

  // Si el grup no existeix, el servidor en denega les despeses i no s'acabarien de carregar
  // mai. La denegació també ho confirma quan el document surt de la còpia local, perquè
  // llavors Firestore no torna a avisar. Sense connexió no es pot saber, i no es dona per fet.
  const isMissing = state.loadStatus.trip && !state.error && !state.rawTripData && (state.isTripConfirmed || state.accessDenied);

  // Firestore dona per acabada una subscripció denegada: quan la persona s'uneix, cal
  // tornar-la a obrir. Només en passar de no-membre a membre, per no entrar en bucle si
  // el servidor continués denegant l'accés per un altre motiu.
  const wasOutside = useRef(false);
  useEffect(() => {
    if (needsToJoin) {
      wasOutside.current = true;
    } else if (wasOutside.current && isMember) {
      wasOutside.current = false;
      dispatch({ type: 'ACCESS_RETRY' });
      setSubscriptionAttempt(attempt => attempt + 1);
    }
  }, [needsToJoin, isMember]);

  const loading = useMemo(() => {
    if (needsToJoin || isMissing || state.error) return false;
    return !state.loadStatus.trip || !state.loadStatus.expenses || !state.loadStatus.payments;
  }, [state.loadStatus, state.error, needsToJoin, isMissing]);

  const tripData = useMemo(() => {
    if (!state.rawTripData) return null;

    return {
      ...state.rawTripData,
      payments: deduplicate(state.rawTripData.payments || [], state.subPayments),
      logs: deduplicate(state.rawTripData.logs || [], state.subLogs).sort(sortLogsDesc)
    };
  }, [state.rawTripData, state.subPayments, state.subLogs]);

  const pendingIds = useMemo<ReadonlySet<string>>(
    () => new Set([...state.pendingExpenseIds, ...state.pendingPaymentIds]),
    [state.pendingExpenseIds, state.pendingPaymentIds]
  );

  return { 
    tripData, 
    expenses: state.expenses, 
    pendingIds,
    isMember,
    needsToJoin,
    isMissing,
    loading, 
    error: state.error, 
    isOffline 
  };
}