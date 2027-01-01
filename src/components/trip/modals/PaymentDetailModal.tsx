// src/components/trip/modals/PaymentDetailModal.tsx
import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import Modal from '../../Modal';
import Button from '../../Button';
import PaymentRow from '../PaymentRow';
import { muted } from '../../styles';
import { Currency, Payment, TripUser, UserId } from '../../../types';
import { formatDateDisplay, getPaymentMethodLabel } from '../../../utils/formatters';
import { LITERALS } from '../../../constants/literals';

interface PaymentDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  payment: Payment | null;
  users: TripUser[];
  currency: Currency;
  /** Torna `false` si no s'ha pogut anul·lar (l'avís ja el dona qui ho executa). */
  onUndo: (paymentId: string) => Promise<boolean>;
}

/** Una liquidació ja feta. No es pot modificar, perquè no és una despesa: es mira i, si cal, s'anul·la. */
export default function PaymentDetailModal({ isOpen, onClose, payment, users, currency, onUndo }: PaymentDetailModalProps) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isUndoing, setIsUndoing] = useState(false);

  if (!payment) return null;

  const getUser = (id: UserId): TripUser => users.find(u => u.id === id) || { id, name: LITERALS.COMMON.UNKNOWN_USER };

  const handleUndo = async () => {
    setIsUndoing(true);
    const isUndone = await onUndo(payment.id);
    setIsUndoing(false);
    if (isUndone) onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Liquidació">
      <PaymentRow amount={payment.amount} currency={currency} fromUser={getUser(payment.from)} toUser={getUser(payment.to)} />
      <p className={`mt-5 text-center ${muted}`}>{getPaymentMethodLabel(payment.method)} · {formatDateDisplay(payment.date)}</p>

      {/* La confirmació surt aquí mateix: així es veu quina s'anul·la, i «Tornar» no tanca la finestra */}
      {isConfirming ? (
        <div role="group" aria-label="Confirmar l'anul·lació" className="mt-6">
          <p className="text-center font-bold">Si l'anul·les, el deute tornarà a sortir a Saldar.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Button variant="secondary" disabled={isUndoing} onClick={() => setIsConfirming(false)} className="h-14">Tornar</Button>
            <Button variant="danger" haptic="medium" loading={isUndoing} onClick={handleUndo} className="h-14">Sí, anul·la-la</Button>
          </div>
        </div>
      ) : (
        <Button variant="secondary" icon={Undo2} fullWidth onClick={() => setIsConfirming(true)} className="mt-6 h-14">
          Anul·lar la liquidació
        </Button>
      )}
    </Modal>
  );
}
