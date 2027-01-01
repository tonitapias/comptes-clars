// src/components/trip/TripModals.tsx
import React, { Suspense, useCallback, useMemo, useState, useEffect } from 'react';
import { useTripMeta, useTripExpenses } from '../../context/TripContext'; 
import { useTripModals } from '../../hooks/useTripModals';
import { useTripMutations } from '../../hooks/useTripMutations';
import { useHapticFeedback } from '../../hooks/useHapticFeedback';
import { ToastType } from '../Toast';
import { LITERALS } from '../../constants/literals';
import { PaymentMethodId } from '../../types';
import { getSelectableUsers } from '../../utils/participants';
import { MissingParticipant } from '../../utils/expenseParticipants';
import { loadChunk } from '../../utils/loadChunk';

// Carregues asíncrones optimitzades
const ExpenseModal = React.lazy(() => loadChunk(() => import('../modals/ExpenseModal')));
const GroupModal = React.lazy(() => loadChunk(() => import('../modals/GroupModal')));
const ActivityModal = React.lazy(() => loadChunk(() => import('../modals/ActivityModal')));
const TripSettingsModal = React.lazy(() => loadChunk(() => import('./modals/TripSettingsModal')));
const TripSettleModal = React.lazy(() => loadChunk(() => import('./modals/TripSettleModal')));
const PaymentDetailModal = React.lazy(() => loadChunk(() => import('./modals/PaymentDetailModal')));
const AddToExpensesModal = React.lazy(() => loadChunk(() => import('./modals/AddToExpensesModal')));
const ConfirmActionModal = React.lazy(() => loadChunk(() => import('../modals/ConfirmActionModal')));

const LazyModal = ({ isOpen, children }: { isOpen: boolean, children: React.ReactNode }) => {
  const [hasMounted, setHasMounted] = useState(isOpen);
  
  useEffect(() => {
    if (isOpen && !hasMounted) {
      setHasMounted(true);
    }
  }, [isOpen, hasMounted]);

  if (!hasMounted) return null;

  return <Suspense fallback={null}>{children}</Suspense>;
};

interface TripModalsProps {
  modals: ReturnType<typeof useTripModals>;
  mutations: ReturnType<typeof useTripMutations>['mutations'];
  missingParticipants: MissingParticipant[];
  showToast: (msg: string, type?: ToastType) => void;
}

const TripModals = React.memo(function TripModals({ modals, mutations, missingParticipants, showToast }: TripModalsProps) {
  const { trigger } = useHapticFeedback();
  const { tripData } = useTripMeta();
  const { expenses } = useTripExpenses();

  const { 
    confirmAction, closeConfirmAction, closeExpenseModal, 
    settleModalData, setSettleModalData, openedPayment, setOpenedPayment,
    editingExpense, isExpenseModalOpen, expenseModalSession, isGroupModalOpen, setGroupModalOpen, groupModalTab,
    isActivityOpen, setActivityOpen, isSettingsOpen, setSettingsOpen, openConfirmAction,
    missingUserId, setMissingUserId
  } = modals;

  const { deleteExpense, deletePayment, settleDebt, updateTripSettings, leaveTrip, removeMember, updateHeadcount, addParticipantToExpenses, addGuest, claimGuestProfile, unlinkAccount, deleteTrip } = mutations;

  const canChangeCurrency = useMemo(() => expenses?.length === 0, [expenses?.length]);
  
  const handleDeleteExpense = useCallback(async () => {
    trigger('medium');
    if (confirmAction?.id) await deleteExpense(String(confirmAction.id));
    closeConfirmAction();
    closeExpenseModal();
  }, [trigger, confirmAction?.id, deleteExpense, closeConfirmAction, closeExpenseModal]);

  const handleSettleConfirm = useCallback(async (method: PaymentMethodId) => {
    if (!settleModalData) return false;
    const success = await settleDebt(settleModalData, method);
    if (success) { 
        setSettleModalData(null); 
    }
    return success;
  }, [settleModalData, settleDebt, setSettleModalData]);

  if (!tripData) return null;

  return (
    <>
      <LazyModal isOpen={isExpenseModalOpen}>
        <ExpenseModal 
          key={expenseModalSession} 
          isOpen={isExpenseModalOpen} 
          onClose={closeExpenseModal} 
          initialData={editingExpense} 
          users={getSelectableUsers(tripData.users, editingExpense)} 
          currency={tripData.currency} 
          tripId={tripData.id} 
          onDelete={(id) => {
              trigger('medium');
              openConfirmAction({ type: 'delete_expense', id, title: LITERALS.MODALS.CONFIRM.DELETE_EXPENSE_TITLE, message: LITERALS.MODALS.CONFIRM.DELETE_EXPENSE_MSG });
          }} 
          showToast={showToast} 
        />
      </LazyModal>

      <LazyModal isOpen={isGroupModalOpen}>
        <GroupModal isOpen={isGroupModalOpen} onClose={() => setGroupModalOpen(false)} showToast={showToast} initialTab={groupModalTab} removeMember={removeMember} updateHeadcount={updateHeadcount} addGuest={addGuest} claimGuestProfile={claimGuestProfile} unlinkAccount={unlinkAccount} />
      </LazyModal>

      <LazyModal isOpen={isActivityOpen}>
        <ActivityModal isOpen={isActivityOpen} onClose={() => setActivityOpen(false)} />
      </LazyModal>

      <LazyModal isOpen={isSettingsOpen}>
        <TripSettingsModal isOpen={isSettingsOpen} onClose={() => setSettingsOpen(false)} canChangeCurrency={canChangeCurrency} onUpdate={updateTripSettings} onLeave={leaveTrip} onDelete={deleteTrip} />
      </LazyModal>

      <LazyModal isOpen={!!settleModalData}>
        <TripSettleModal isOpen={!!settleModalData} onClose={() => setSettleModalData(null)} settlement={settleModalData} onConfirm={handleSettleConfirm} />
      </LazyModal>
      
      <LazyModal isOpen={!!openedPayment}>
        <PaymentDetailModal
          key={openedPayment?.id}
          isOpen={!!openedPayment}
          onClose={() => setOpenedPayment(null)}
          payment={openedPayment}
          users={tripData.users}
          currency={tripData.currency}
          onUndo={deletePayment}
        />
      </LazyModal>

      <LazyModal isOpen={!!missingUserId}>
        <AddToExpensesModal
          key={missingUserId}
          isOpen={!!missingUserId}
          onClose={() => setMissingUserId(null)}
          missing={missingParticipants.find(m => m.user.id === missingUserId)}
          users={tripData.users}
          currency={tripData.currency}
          onConfirm={addParticipantToExpenses}
        />
      </LazyModal>

      <LazyModal isOpen={!!confirmAction}>
        <ConfirmActionModal
          isOpen={!!confirmAction}
          onClose={closeConfirmAction}
          onConfirm={handleDeleteExpense}
          title={confirmAction?.title}
          message={confirmAction?.message}
          trigger={trigger}
        />
      </LazyModal>
    </>
  );
});

export default TripModals;