// src/hooks/useTripMutations.ts
import { useState, useCallback, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { parseAppError } from '../utils/errorHandler';
import { useTripMeta, useTripExpenses, useTripDispatch } from '../context/TripContext';
import { ToastType } from '../components/Toast';
import { calculateBalances, canUserLeaveTrip, getUserBalance } from '../services/billingService'; 
import { Currency, Settlement, Payment, Expense, PaymentMethodId, TripData, unbrand } from '../types'; 
import { LITERALS } from '../constants/literals';
import { BUSINESS_RULES } from '../config/businessRules';
import { TripService } from '../services/tripService';
import { onLateWriteError, WriteOutcome } from '../utils/pendingWrites';
import { getKnownRoster } from '../utils/expenseParticipants';
import { findUserByAccount, getOwnerUid, hasMovements } from '../utils/guests';

// --- DICCIONARI DE FALLBACKS D'ERROR ---
const LEAVE_ERRORS_FALLBACK: Record<string, string> = {
  'ERRORS.TRIP_NOT_FOUND': "No s'ha trobat el viatge",
  'ERRORS.LAST_MEMBER_ACTIVE': "Ets l'últim membre actiu. Elimina el projecte sencer a 'Configuració'.",
  'ERRORS.CANNOT_LEAVE_DEBTS': "No pots sortir del viatge fins que no saldis els teus deutes o et paguin el que et deuen."
};

// ============================================================================
// LÒGICA DE NEGOCI PURA (Desacoblada de React - Fàcilment Testejable)
// ============================================================================

// Exportada perquè és l'ÚNICA definició de "qui és el propietari" a tota
// l'app — LandingPage.tsx la reutilitza en comptes de reimplementar-la.
export const isUserOwner = (tripData: TripData, userId: string): boolean => {
  return getOwnerUid(tripData) === userId;
};

// [FASE 2 MILLORA]: Centralitzem les regles de negoci fora del cicle de vida de React
async function validateAndPrepareLeave(
  targetTripId: string,
  currentUserUid: string,
  localTripData: TripData | null,
  localExpenses: Expense[]
) {
  let tripUsers = localTripData?.users || [];
  let balances = [];
  let isOwner = false;

  // 1. Resolució de dades (Local vs Remot)
  if (localTripData && localTripData.id === targetTripId) {
    balances = calculateBalances(localExpenses, tripUsers, localTripData.payments || []);
    isOwner = isUserOwner(localTripData, currentUserUid);
  } else {
    const fetchedTrip = await TripService.getTrip(targetTripId);
    if (!fetchedTrip) throw new Error('ERRORS.TRIP_NOT_FOUND');
    
    const fetchedExpenses = await TripService.getTripExpenses(targetTripId);
    tripUsers = fetchedTrip.users;
    balances = calculateBalances(fetchedExpenses, tripUsers, fetchedTrip.payments || []);
    isOwner = isUserOwner(fetchedTrip, currentUserUid);
  }

  // 2. Avaluació de regles de negoci
  const myUser = tripUsers.find(u => u.linkedUid === currentUserUid);
  
  if (isOwner && tripUsers.filter(u => !u.isDeleted).length <= 1) {
    throw new Error('ERRORS.LAST_MEMBER_ACTIVE');
  }

  if (!canUserLeaveTrip(myUser?.id, balances, BUSINESS_RULES.MAX_LEAVE_BALANCE_MARGIN)) {
    throw new Error('ERRORS.CANNOT_LEAVE_DEBTS');
  }

  // 3. Preparació de l'acció
  const myBalanceAmount = unbrand(getUserBalance(myUser?.id, balances));

  return {
    internalUserId: myUser ? myUser.id : currentUserUid,
    myBalanceAmount
  };
}

// ============================================================================
// HOOK D'ORQUESTRACIÓ DE LA UI
// ============================================================================

export function useTripMutations() {
  const navigate = useNavigate();
  const { t } = useTranslation(); 
  
  const { tripData, currentUser, isOffline } = useTripMeta();
  const { expenses } = useTripExpenses();
  const actions = useTripDispatch();
  
  const [toast, setToast] = useState<{ msg: string; type: ToastType; duration?: number } | null>(null);

  // --- Helpers de UI ---
  const showToast = useCallback((msg: string, type: ToastType = 'success', duration?: number) => setToast({ msg, type, duration }), []);
  const clearToast = useCallback(() => setToast(null), []);

  const notifySuccess = useCallback((msg: string, outcome?: WriteOutcome) => {
    const isPending = isOffline || outcome === 'pending';
    showToast(isPending ? `${msg} ${t('COMMON.OFFLINE_PENDING', LITERALS.COMMON.OFFLINE_PENDING)}` : msg, isPending ? 'warning' : 'success');
  }, [isOffline, showToast, t]);

  // Un canvi desat en local que el servidor rebutja més tard desapareix de la
  // pantalla: cal dir-ho, perquè en el seu moment vam confirmar que estava desat.
  useEffect(() => onLateWriteError((error) => {
    showToast(`${t('ERRORS.LATE_WRITE_REJECTED', LITERALS.ERRORS.LATE_WRITE_REJECTED)} ${parseAppError(error, t)}`, 'error', 8000);
  }), [showToast, t]);

  const requireOnlineForCritical = useCallback((): boolean => {
    if (isOffline) {
      showToast(t('COMMON.OFFLINE_CRITICAL_ERROR', "Acció denegada: Necessites connexió per a canvis crítics."), 'error');
      return false;
    }
    return true;
  }, [isOffline, showToast, t]);

  // --- Mutacions de suport ---
  const evaluateSettledState = useCallback(async (updatedExpenses: Expense[], updatedPayments: Payment[]) => {
    if (!tripData?.id || !tripData?.users) return;
    try {
      const newBalances = calculateBalances(updatedExpenses, tripData.users, updatedPayments);
      const isSettledNow = newBalances.every(b => Math.abs(unbrand(b.amount)) < BUSINESS_RULES.SETTLED_TOLERANCE_MARGIN);
      
      if (tripData.isSettled !== isSettledNow) {
        TripService.updateTripSettledState(tripData.id, isSettledNow).catch(err => {
            console.warn("[Background Sync] Error actualitzant l'estat saldat", err);
        });
      }
    } catch (error) {
      console.error("[EvaluateSettledState Error]: Error al calcular l'estat saldat.", error);
    }
  }, [tripData?.id, tripData?.users, tripData?.isSettled]);

  // --- Mutacions Principals ---
  
  const updateTripSettings = useCallback(async (name: string, currency: Currency) => {
    try {
      const res = await actions.updateTripSettings(name, new Date().toISOString(), currency);
      if (!res.success) {
        showToast(res.error || t('ACTIONS.UPDATE_ERROR', LITERALS.ACTIONS.UPDATE_ERROR), 'error');
        return false;
      }
      const isCurrencyUpdate = Boolean(currency);
      notifySuccess(t(isCurrencyUpdate ? 'ACTIONS.UPDATE_SETTINGS_SUCCESS' : 'ACTIONS.UPDATE_NAME_SUCCESS'), res.data);
      return true;
    } catch (e: unknown) { 
      showToast(parseAppError(e, t), 'error'); 
      return false;
    }
  }, [actions, showToast, t, notifySuccess]); 

  const settleDebt = useCallback(async (settlement: Settlement, method: PaymentMethodId = 'manual') => {
    if (!tripData) return false;
    try {
      const res = await actions.settleDebt(settlement, method);
      if (res.success) {
        const simulatedPayment: Payment = {
          id: `temp-${Date.now()}`, from: settlement.from, to: settlement.to, amount: settlement.amount, date: new Date().toISOString(), method
        };
        await evaluateSettledState(expenses, [...(tripData.payments || []), simulatedPayment]);
        notifySuccess(t('ACTIONS.SETTLE_SUCCESS', 'Deute saldat correctament'), res.data);
        return true;
      }
      showToast(res.error || t('ACTIONS.SETTLE_ERROR', LITERALS.ACTIONS.SETTLE_ERROR), 'error');
      return false;
    } catch (e: unknown) { 
      showToast(parseAppError(e, t), 'error'); return false;
    }
  }, [actions, showToast, t, expenses, tripData, notifySuccess, evaluateSettledState]); 

  const deleteExpense = useCallback(async (id: string) => {
    if (!tripData) return false;
    try {
      const res = await actions.deleteExpense(id);
      if (res.success) {
        await evaluateSettledState(expenses.filter(e => e.id !== id), tripData.payments || []);
        notifySuccess(t('ACTIONS.DELETE_EXPENSE_SUCCESS', LITERALS.ACTIONS.DELETE_EXPENSE_SUCCESS), res.data);
        return true;
      }
      showToast(res.error || t('ACTIONS.DELETE_EXPENSE_ERROR', LITERALS.ACTIONS.DELETE_EXPENSE_ERROR), 'error');
      return false;
    } catch (e: unknown) { 
      showToast(parseAppError(e, t), 'error'); return false;
    }
  }, [actions, showToast, t, expenses, tripData, notifySuccess, evaluateSettledState]); 

  const deletePayment = useCallback(async (id: string) => {
    if (!tripData) return false;
    try {
      const currentPayments = tripData.payments || [];
      const outcome = await TripService.deletePayment(tripData.id, id, currentPayments);
      await evaluateSettledState(expenses, currentPayments.filter(p => p.id !== id));
      notifySuccess(t('ACTIONS.CANCEL_SETTLEMENT_SUCCESS', 'Liquidació anul·lada correctament'), outcome);
      return true;
    } catch (e: unknown) { 
      showToast(parseAppError(e, t), 'error'); return false;
    }
  }, [showToast, t, expenses, tripData, notifySuccess, evaluateSettledState]);

  // [FASE 1 FIX]: Canviem 'any' per 'unknown' i fem la comprovació tipada
  const leaveTrip = useCallback(async (targetTripId?: string) => {
    if (!requireOnlineForCritical() || !currentUser) return;
    const idToLeave = targetTripId || tripData?.id;
    if (!idToLeave) return;

    try {
      // 1. Demanem les instruccions a la funció pura de domini
      const { internalUserId, myBalanceAmount } = await validateAndPrepareLeave(
        idToLeave, currentUser.uid, tripData, expenses
      );

      // 2. Executem l'acció real
      const res = await actions.leaveTrip(internalUserId, myBalanceAmount);

      // 3. Responem a la UI
      if (res.success) {
        showToast(t('ACTIONS.LEAVE_TRIP_SUCCESS', "Has abandonat el viatge correctament."), "success");
        if (tripData?.id === idToLeave) {
          localStorage.removeItem('cc-last-trip-id');
          navigate('/');
        }
      } else {
        showToast(res.error || t('ERRORS.LEAVE_TRIP_FAILED', "No s'ha pogut sortir del viatge"), 'error');
      }
    } catch (e: unknown) {
      // Ara interceptem l'error de forma segura
      const errorMessage = e instanceof Error ? e.message : String(e);
      if (LEAVE_ERRORS_FALLBACK[errorMessage]) {
        showToast(t(errorMessage, LEAVE_ERRORS_FALLBACK[errorMessage]), 'error');
      } else {
        showToast(parseAppError(e, t), 'error');
      }
    }
  }, [actions, currentUser, tripData, expenses, navigate, showToast, t, requireOnlineForCritical]); 
  
  // Un membre n'expulsa un ALTRE (p. ex. un convidat afegit per error). A
  // diferència de `leaveTrip`, no hi ha "usuari actual" a validar: comprovem
  // el saldo del membre EXPULSAT abans d'escriure res.
  const removeMember = useCallback(async (targetUserId: string, targetUserName: string) => {
    if (!requireOnlineForCritical() || !tripData) return false;

    const balances = calculateBalances(expenses, tripData.users, tripData.payments || []);
    if (!canUserLeaveTrip(targetUserId, balances, BUSINESS_RULES.MAX_LEAVE_BALANCE_MARGIN)) {
      showToast(t('ERRORS.CANNOT_REMOVE_DEBTS', LITERALS.ERRORS.CANNOT_REMOVE_DEBTS), 'error');
      return false;
    }

    try {
      const res = await actions.removeMember(targetUserId);
      if (res.success) {
        notifySuccess(`${targetUserName} ${t('ACTIONS.REMOVE_MEMBER_SUCCESS', LITERALS.ACTIONS.REMOVE_MEMBER_SUCCESS)}`);
        return true;
      }
      showToast(res.error || t('ERRORS.UNEXPECTED', LITERALS.ERRORS.UNEXPECTED), 'error');
      return false;
    } catch (e: unknown) {
      showToast(parseAppError(e, t), 'error');
      return false;
    }
  }, [actions, tripData, expenses, showToast, t, notifySuccess, requireOnlineForCritical]);

  const updateHeadcount = useCallback(async (targetUserId: string, headcount: number) => {
    if (!requireOnlineForCritical()) return false;
    const res = await actions.updateHeadcount(targetUserId, headcount);
    if (!res.success) {
      showToast(res.error || t('ERRORS.UNEXPECTED', LITERALS.ERRORS.UNEXPECTED), 'error');
      return false;
    }
    notifySuccess(t('ACTIONS.UPDATE_HEADCOUNT_SUCCESS', LITERALS.ACTIONS.UPDATE_HEADCOUNT_SUCCESS));
    return true;
  }, [actions, showToast, t, notifySuccess, requireOnlineForCritical]);

  const addParticipantToExpenses = useCallback(async (targetUserId: string, includeIds: string[], excludeIds: string[]) => {
    if (!requireOnlineForCritical() || !tripData) return false;
    const included = new Set(includeIds);
    const affected = new Set([...includeIds, ...excludeIds]);
    const decisions = expenses
      .filter(e => affected.has(String(e.id)))
      .map(e => ({
        expenseId: String(e.id),
        include: included.has(String(e.id)),
        roster: getKnownRoster(e, expenses, tripData.users)
      }));

    const res = await actions.addParticipantToExpenses(targetUserId, decisions);
    if (!res.success) {
      showToast(res.error || t('ERRORS.UNEXPECTED', LITERALS.ERRORS.UNEXPECTED), 'error');
      return false;
    }
    notifySuccess(t('ACTIONS.ADD_TO_EXPENSES_SUCCESS', LITERALS.ACTIONS.ADD_TO_EXPENSES_SUCCESS));
    return true;
  }, [actions, expenses, tripData, showToast, t, notifySuccess, requireOnlineForCritical]);

  const addGuest = useCallback(async (name: string, headcount: number) => {
    if (!requireOnlineForCritical()) return false;
    const res = await actions.addGuest(name, headcount);
    if (!res.success) {
      showToast(res.error || t('ERRORS.UNEXPECTED', LITERALS.ERRORS.UNEXPECTED), 'error');
      return false;
    }
    notifySuccess(t('ACTIONS.ADD_GUEST_SUCCESS', LITERALS.ACTIONS.ADD_GUEST_SUCCESS));
    return true;
  }, [actions, showToast, t, notifySuccess, requireOnlineForCritical]);

  // La fitxa amb què es va entrar per error es descarta: només es pot fer si està buida.
  const claimGuestProfile = useCallback(async (guestId: string) => {
    if (!requireOnlineForCritical() || !tripData || !currentUser) return false;
    const myUser = findUserByAccount(tripData.users, currentUser.uid);
    if (myUser && hasMovements(myUser.id, expenses, tripData.payments || [])) {
      showToast(t('ERRORS.CLAIM_HAS_MOVEMENTS', LITERALS.ERRORS.CLAIM_HAS_MOVEMENTS), 'error', 6000);
      return false;
    }
    const res = await actions.claimGuestProfile(guestId, currentUser);
    if (!res.success) {
      showToast(res.error || t('ERRORS.UNEXPECTED', LITERALS.ERRORS.UNEXPECTED), 'error');
      return false;
    }
    notifySuccess(t('ACTIONS.CLAIM_GUEST_SUCCESS', LITERALS.ACTIONS.CLAIM_GUEST_SUCCESS));
    return true;
  }, [actions, currentUser, tripData, expenses, showToast, t, notifySuccess, requireOnlineForCritical]);

  const unlinkAccount = useCallback(async (userId: string) => {
    if (!requireOnlineForCritical()) return false;
    const res = await actions.unlinkAccount(userId);
    if (!res.success) {
      showToast(res.error || t('ERRORS.UNEXPECTED', LITERALS.ERRORS.UNEXPECTED), 'error');
      return false;
    }
    notifySuccess(t('ACTIONS.UNLINK_ACCOUNT_SUCCESS', LITERALS.ACTIONS.UNLINK_ACCOUNT_SUCCESS));
    return true;
  }, [actions, showToast, t, notifySuccess, requireOnlineForCritical]);

  const deleteTrip = useCallback(async () => {
    if (!requireOnlineForCritical() || !tripData || !currentUser) return;
    if (!isUserOwner(tripData, currentUser.uid)) {
        showToast(t('ERRORS.ONLY_OWNER_CAN_DELETE', "Accés denegat: Només el creador pot eliminar el projecte sencer."), 'error');
        return; 
    }
    try {
      const res = await actions.deleteTrip();
      if (!res.success) {
        showToast(res.error || t('ACTIONS.DELETE_TRIP_ERROR', LITERALS.ACTIONS.DELETE_TRIP_ERROR), 'error');
        return;
      }
      showToast(t('ACTIONS.DELETE_TRIP_SUCCESS', LITERALS.ACTIONS.DELETE_TRIP_SUCCESS));
      localStorage.removeItem('cc-last-trip-id');
      navigate('/');
    } catch (e: unknown) { 
      showToast(parseAppError(e, t), 'error'); 
    }
  }, [actions, navigate, showToast, t, tripData, currentUser, requireOnlineForCritical]); 

  const memoizedMutations = useMemo(() => ({
    updateTripSettings, settleDebt, deleteExpense, deletePayment, leaveTrip, removeMember, updateHeadcount, addParticipantToExpenses, addGuest, claimGuestProfile, unlinkAccount, deleteTrip
  }), [updateTripSettings, settleDebt, deleteExpense, deletePayment, leaveTrip, removeMember, updateHeadcount, addParticipantToExpenses, addGuest, claimGuestProfile, unlinkAccount, deleteTrip]);

  return { toast, showToast, clearToast, mutations: memoizedMutations };
}