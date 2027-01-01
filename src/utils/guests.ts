// src/utils/guests.ts
// Convidats: participants afegits a mà que encara no tenen compte. Quan la persona
// entra, el seu compte s'enllaça a la fitxa que ja existia (mateix `id`), i així
// conserva les despeses, les parts i els pagaments sense sortir duplicada.

import { Expense, Payment, TripData, TripUser, UserId } from '../types';
import { getActiveUsers } from './participants';

export const getGuests = (users: TripUser[]): TripUser[] =>
  getActiveUsers(users).filter(u => !u.linkedUid);

export const findUserByAccount = (users: TripUser[], uid: string): TripUser | undefined =>
  users.find(u => u.linkedUid === uid);

/** Pagador que proposa una despesa nova: qui l'apunta o, si no surt a la llista, el primer. */
export const getDefaultPayerId = (users: TripUser[], uid: string | undefined): UserId =>
  ((uid && findUserByAccount(users, uid)) || users[0])?.id ?? '';

/** Compte de qui ha creat el grup (els grups antics no tenen `ownerId`), com a les regles. */
export const getOwnerUid = (trip: Pick<TripData, 'ownerId' | 'memberUids'>): string | undefined =>
  trip.ownerId ?? trip.memberUids?.[0];

// "Pere", " pere " i "Père" són el mateix nom per a qui l'ha de triar d'una llista.
const normalizeName = (name: string): string =>
  name.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase();

export const isNameTaken = (name: string, users: TripUser[]): boolean =>
  getActiveUsers(users).some(u => normalizeName(u.name) === normalizeName(name));

/**
 * Enllaça un compte a la fitxa d'un convidat. Si el compte ja en tenia una altra al
 * grup (va entrar com a nou per error), aquella queda eliminada. Els camps que canvia
 * a la fitxa són els únics que permeten les regles (`claimsGuestProfile`).
 */
export const claimGuest = (
  users: TripUser[],
  guestId: UserId,
  account: { uid: string; photoURL: string | null }
): TripUser[] => {
  if (!getGuests(users).some(g => g.id === guestId)) throw new Error('ERRORS.GUEST_NOT_AVAILABLE');

  return users.map(u => {
    if (u.id === guestId) return { ...u, linkedUid: account.uid, isAuth: true, photoUrl: account.photoURL || null };
    if (u.linkedUid === account.uid) return { ...u, linkedUid: null, isAuth: false, isDeleted: true };
    return u;
  });
};

/**
 * Qualsevol membre pot desfer una vinculació equivocada, excepte la de qui ha creat el
 * grup: aquesta només la pot desfer ell mateix. Als grups antics sense `ownerId` tampoc,
 * perquè el propietari és el primer de `memberUids` i en sortir-ne passaria a ser un altre.
 */
export const canUnlinkAccount = (
  trip: Pick<TripData, 'ownerId' | 'memberUids'>,
  target: Pick<TripUser, 'linkedUid'>,
  actorUid: string | undefined
): boolean => {
  if (!target.linkedUid) return false;
  if (target.linkedUid !== getOwnerUid(trip)) return true;
  return !!trip.ownerId && target.linkedUid === actorUid;
};

/** Torna una fitxa a "convidat" sense tocar-ne les despeses. */
export const unlinkAccount = (users: TripUser[], userId: UserId): TripUser[] =>
  users.map(u => (u.id === userId ? { ...u, linkedUid: null, isAuth: false, photoUrl: null } : u));

/** Si surt a alguna despesa o liquidació: aleshores la fitxa no es pot descartar. */
export const hasMovements = (userId: UserId, expenses: Expense[], payments: Payment[]): boolean =>
  expenses.some(e => e.payer === userId || e.involved.includes(userId) || (e.splitDetails?.[userId] ?? 0) > 0)
  || payments.some(p => p.from === userId || p.to === userId);
