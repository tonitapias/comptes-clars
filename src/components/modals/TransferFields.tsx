import PaymentRow from '../trip/PaymentRow';
import { Currency, MoneyCents, TripUser, UserId } from '../../types';
import { muted } from '../styles';
import UserSelect from './UserSelect';

interface TransferFieldsProps {
  amount: MoneyCents;
  currency: Currency;
  users: TripUser[];
  payerId: UserId;
  /** Buit mentre no s'ha triat qui rep els diners. */
  receiverId: UserId;
  onPayerChange: (userId: UserId) => void;
  onReceiverChange: (userId: UserId) => void;
}

/** Una transferència no es reparteix: només cal dir qui paga i qui ho rep. */
export default function TransferFields({ amount, currency, users, payerId, receiverId, onPayerChange, onReceiverChange }: TransferFieldsProps) {
  const getUser = (id: UserId) => users.find(u => u.id === id);

  return (
    <>
      {/* Els noms ja surten als desplegables de sota */}
      <PaymentRow amount={amount} currency={currency} fromUser={getUser(payerId)} toUser={getUser(receiverId)} showNames={false} />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <UserSelect label="Qui paga" users={users} value={payerId} onChange={onPayerChange} />
        <UserSelect label="Qui ho rep" users={users.filter(u => u.id !== payerId)} value={receiverId} onChange={onReceiverChange} />
      </div>
      <p className={`mt-4 text-sm ${muted}`}>No compta com a despesa del grup.</p>
    </>
  );
}
