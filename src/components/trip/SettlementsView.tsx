import { CircleCheck } from 'lucide-react';
import Button from '../Button';
import PaymentRow from './PaymentRow';
import { Settlement, TripUser } from '../../types';
import { useTripMeta } from '../../context/TripContext';
import { useHapticFeedback } from '../../hooks/useHapticFeedback';
import { PiggyBankSecret } from './PiggyBankSecret'; // <-- IMPORTEM L'EASTER EGG

interface SettlementsViewProps {
  settlements: Settlement[];
  onSettle: (settlement: Settlement) => void;
}

export default function SettlementsView({ settlements, onSettle }: SettlementsViewProps) {
  const { tripData, currentUser } = useTripMeta();
  const { trigger } = useHapticFeedback();

  if (!tripData) return null;
  const { users, currency } = tripData;

  const getUser = (id: string) => users.find(u => u.id === id) || { name: 'Desconegut', id: 'unknown' } as TripUser;

  if (settlements.length === 0) {
    return (
      <div className="flex flex-col items-center py-16 text-center">
        <h2 className="font-display font-black text-3xl sm:text-4xl leading-tight tracking-[-0.03em]">Tot quadrat</h2>
        <p className="mt-3 text-lg">El grup està en pau. <br/>No hi ha deutes pendents.</p>
        
        {/* 🐣 EASTER EGG INJECTAT AQUÍ */}
        <PiggyBankSecret isSettled={true} />
      </div>
    );
  }

  // Primer els pagaments de qui mira la pantalla: són els que ha de trobar de seguida.
  const myId = users.find(u => u.linkedUid && u.linkedUid === currentUser?.uid)?.id;
  const mine = settlements.filter(s => s.from === myId || s.to === myId);
  const others = settlements.filter(s => !mine.includes(s));

  const renderList = (list: Settlement[], isMine: boolean) => (
    <ul className="mt-3 space-y-3">
      {list.map((settlement, index) => (
        <li key={`${settlement.from}-${settlement.to}-${index}`} className="p-4 sm:p-6 rounded-[1.75rem] bg-white dark:bg-cacau">
          <PaymentRow amount={settlement.amount} currency={currency} fromUser={getUser(settlement.from)} toUser={getUser(settlement.to)} />
          <Button icon={CircleCheck} variant={isMine ? 'primary' : 'secondary'} haptic="none" fullWidth onClick={() => { trigger('success'); onSettle(settlement); }} className="mt-4 h-12">
            Marcar com a liquidat
          </Button>
        </li>
      ))}
    </ul>
  );

  return (
    <section className="pb-28">
      <h2 className="font-display font-bold text-xl sm:text-2xl leading-tight tracking-[-0.04em] text-balance">
        Amb {settlements.length === 1 ? '1 pagament' : `${settlements.length} pagaments`}, esteu en pau.
      </h2>

      {mine.length > 0 && others.length > 0 ? (
        <>
          <h3 className="mt-5 text-lg font-bold">{mine[0].to === myId ? 'El que et deuen' : mine.length === 1 ? 'El teu pagament' : 'Els teus pagaments'}</h3>
          {renderList(mine, true)}
          <h3 className="mt-7 text-lg font-bold">Els altres pagaments</h3>
          {renderList(others, false)}
        </>
      ) : renderList(settlements, mine.length > 0)}
    </section>
  );
}
