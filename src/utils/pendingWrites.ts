// src/utils/pendingWrites.ts

/**
 * Firestore aplica les escriptures a la còpia local a l'instant, però la promesa
 * de `commit()` no es resol fins que el SERVIDOR les confirma. Sense connexió això
 * vol dir "mai": esperar-la deixava els formularis bloquejats fins que tornava la xarxa.
 */
export type WriteOutcome = 'synced' | 'pending';

// Temps que esperem la confirmació del servidor abans de donar l'escriptura per
// "desada en local". Prou llarg perquè un rebuig (p. ex. permisos) arribi a temps
// de mostrar-se al mateix formulari.
const SYNC_WAIT_MS = 4000;

type LateErrorListener = (error: unknown) => void;
const lateErrorListeners = new Set<LateErrorListener>();

/**
 * Avisa quan el servidor rebutja una escriptura que ja havíem donat per pendent
 * (Firestore la desfà a la còpia local, i la dada desapareix de la pantalla).
 */
export const onLateWriteError = (listener: LateErrorListener): (() => void) => {
  lateErrorListeners.add(listener);
  return () => { lateErrorListeners.delete(listener); };
};

interface SyncableDoc {
  id: string;
  metadata: { hasPendingWrites: boolean };
}

/**
 * Documents amb canvis que el servidor encara no ha confirmat. Retorna el conjunt
 * anterior si no ha canviat, per no provocar re-renders.
 */
export const getPendingIds = (docs: SyncableDoc[], previous: ReadonlySet<string>): ReadonlySet<string> => {
  const ids = docs.filter(d => d.metadata.hasPendingWrites).map(d => d.id);
  const isUnchanged = ids.length === previous.size && ids.every(id => previous.has(id));
  return isUnchanged ? previous : new Set(ids);
};

const isBrowserOnline = (): boolean =>
  typeof navigator === 'undefined' || navigator.onLine !== false;

/**
 * Espera l'escriptura un temps raonable. Si el servidor la rebutja a temps, llança
 * l'error; si no contesta, retorna 'pending' i Firestore la sincronitzarà sol.
 */
export const waitForSync = (
  write: Promise<unknown>,
  waitMs: number = isBrowserOnline() ? SYNC_WAIT_MS : 0
): Promise<WriteOutcome> =>
  new Promise((resolve, reject) => {
    let isPending = false;

    const timer = setTimeout(() => {
      isPending = true;
      resolve('pending');
    }, waitMs);

    write.then(
      () => {
        clearTimeout(timer);
        resolve('synced');
      },
      (error: unknown) => {
        clearTimeout(timer);
        if (!isPending) {
          reject(error);
          return;
        }
        console.error('El servidor ha rebutjat un canvi desat en local:', error);
        lateErrorListeners.forEach(listener => listener(error));
      }
    );
  });
