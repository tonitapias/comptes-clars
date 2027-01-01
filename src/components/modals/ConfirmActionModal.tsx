// src/components/modals/ConfirmActionModal.tsx
import Modal from '../Modal';
import Button from '../Button';
import { LITERALS } from '../../constants/literals';
import { useHapticFeedback } from '../../hooks/useHapticFeedback';

interface ConfirmActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
  trigger: ReturnType<typeof useHapticFeedback>['trigger'];
}

export default function ConfirmActionModal({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title, 
  message, 
  trigger 
}: ConfirmActionModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title || LITERALS.MODALS.CONFIRM.DEFAULT_TITLE}>
      <p className="leading-relaxed">{message}</p>
      <div className="mt-7 grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={() => { trigger('light'); onClose(); }} className="h-14">
          {LITERALS.MODALS.CONFIRM.BTN_CANCEL}
        </Button>
        <Button variant="danger" onClick={onConfirm} className="h-14">
          {LITERALS.MODALS.CONFIRM.BTN_DELETE}
        </Button>
      </div>
    </Modal>
  );
}