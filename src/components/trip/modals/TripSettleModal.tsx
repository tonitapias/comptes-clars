// src/components/trip/modals/TripSettleModal.tsx
import React, { useState, useMemo, useCallback } from 'react';
import { Smartphone, Banknote, Building2, CreditCard, LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../../Modal';
import Button from '../../Button';
import PaymentRow from '../PaymentRow';
import { focusInside, optionOff, optionOn } from '../../styles';
import { Settlement, TripUser, PaymentMethodId } from '../../../types';
import { useTripMeta } from '../../../context/TripContext'; 
import { useHapticFeedback } from '../../../hooks/useHapticFeedback';
import { LITERALS } from '../../../constants/literals';

// [MILLORA RISC ZERO]: Ara utilitza el tipus PaymentMethodId global i és fàcilment ampliable
const PAYMENT_METHOD_CONFIG: Array<{ id: PaymentMethodId, icon: LucideIcon, translationKey: string, fallback: string }> = [
  { id: 'manual', icon: Banknote, translationKey: 'MODALS.PAYMENT_METHODS.MANUAL', fallback: LITERALS.MODALS.PAYMENT_METHODS.MANUAL },
  { id: 'bizum', icon: Smartphone, translationKey: 'MODALS.PAYMENT_METHODS.BIZUM', fallback: LITERALS.MODALS.PAYMENT_METHODS.BIZUM },
  { id: 'transfer', icon: Building2, translationKey: 'MODALS.PAYMENT_METHODS.TRANSFER', fallback: LITERALS.MODALS.PAYMENT_METHODS.TRANSFER },
  { id: 'card', icon: CreditCard, translationKey: 'MODALS.PAYMENT_METHODS.CARD', fallback: LITERALS.MODALS.PAYMENT_METHODS.CARD },
];

interface TripSettleModalProps {
  isOpen: boolean;
  onClose: () => void;
  settlement: Settlement | null;
  onConfirm: (method: PaymentMethodId) => Promise<boolean>;
}

const TripSettleModal = React.memo(function TripSettleModal({ isOpen, onClose, settlement, onConfirm }: TripSettleModalProps) {
  const { tripData } = useTripMeta(); 
  const { trigger } = useHapticFeedback();
  const { t } = useTranslation();
  
  const [method, setMethod] = useState<PaymentMethodId>('manual');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const texts = useMemo(() => ({
    title: t('MODALS.SETTLE.TITLE', LITERALS.MODALS.SETTLE.TITLE),
    methodLabel: t('MODALS.SETTLE.METHOD_LABEL', LITERALS.MODALS.SETTLE.METHOD_LABEL),
    confirm: t('MODALS.SETTLE.BTN_CONFIRM', LITERALS.MODALS.SETTLE.BTN_CONFIRM),
    payment: t('COMMON.PAYMENT', 'Pagament'),
    unknownUser: t('COMMON.UNKNOWN_USER', LITERALS.COMMON.UNKNOWN_USER)
  }), [t]);

  const translatedPaymentMethods = useMemo(() => {
    return PAYMENT_METHOD_CONFIG.map(config => ({
        ...config,
        label: t(config.translationKey, config.fallback)
    }));
  }, [t]);

  const usersById = useMemo(() => {
    if (!tripData?.users) return {};
    return tripData.users.reduce((acc, user) => {
      acc[user.id] = user;
      return acc;
    }, {} as Record<string, TripUser>);
  }, [tripData?.users]);

  const { fromUser, toUser } = useMemo(() => {
    const fallbackUser = { name: texts.unknownUser, photoUrl: null } as TripUser;
    if (!settlement) return { fromUser: fallbackUser, toUser: fallbackUser };
    
    return {
      fromUser: usersById[settlement.from] || fallbackUser,
      toUser: usersById[settlement.to] || fallbackUser
    };
  }, [settlement, usersById, texts.unknownUser]);

  const handleConfirm = useCallback(async () => {
      if (isSubmitting) return; 
      
      trigger('success');
      setIsSubmitting(true);
      
      await onConfirm(method); 
      
      setIsSubmitting(false); 
  }, [isSubmitting, trigger, onConfirm, method]);

  if (!tripData || !settlement) return null;

  const currentMethodLabel = translatedPaymentMethods.find(m => m.id === method)?.label || texts.payment;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={texts.title}>
      <PaymentRow amount={settlement.amount} currency={tripData.currency} fromUser={fromUser} toUser={toUser} />

      <p id="payment-method-label" className="mt-7 font-bold">{texts.methodLabel}</p>
      <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-labelledby="payment-method-label">
        {translatedPaymentMethods.map((pm) => {
          const isSelected = method === pm.id;
          const Icon = pm.icon;
          return (
            <button
              key={pm.id}
              type="button"
              onClick={() => { trigger('selection'); setMethod(pm.id); }}
              disabled={isSubmitting} 
              aria-pressed={isSelected}
              aria-label={`Seleccionar mètode de pagament: ${pm.label}`}
              className={`h-[4.75rem] min-w-0 flex flex-col items-center justify-center gap-1.5 rounded-[1.25rem] transition-colors disabled:opacity-50 ${focusInside} ${isSelected ? optionOn : `bg-clar/60 dark:bg-cacau-dark ${optionOff}`}`}
            >
              <Icon size={22} strokeWidth={2.25} aria-hidden="true" />
              <span className="text-sm font-bold">{pm.label}</span>
            </button>
          );
        })}
      </div>

      <Button onClick={handleConfirm} fullWidth loading={isSubmitting} className="mt-6 h-14">
        {texts.confirm} {currentMethodLabel}
      </Button>
    </Modal>
  );
});

export default TripSettleModal;