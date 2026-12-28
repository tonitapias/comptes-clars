import { User } from 'firebase/auth';
import { UserPlus } from 'lucide-react';
import Button from '../Button';
import JoinIdentityModal from '../modals/JoinIdentityModal';
import { useJoinTrip } from '../../hooks/useJoinTrip';
import { ToastType } from '../Toast';
import { TripData } from '../../types';
import { LITERALS } from '../../constants/literals';

interface JoinTripScreenProps {
  tripData: TripData;
  user: User;
  showToast: (msg: string, type?: ToastType) => void;
  onReturnHome: () => void;
}

/** El que veu qui obre un grup sense ser-ne membre: les despeses no les pot llegir. */
export default function JoinTripScreen({ tripData, user, showToast, onReturnHome }: JoinTripScreenProps) {
  const { join, cancelJoin, isJoining, pendingChoice } = useJoinTrip({
    user,
    onJoined: () => showToast(LITERALS.ACTIONS.JOIN_TRIP_SUCCESS, 'success'),
    onError: (message) => showToast(message, 'error')
  });

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-6 p-6 bg-slate-50 dark:bg-slate-950 text-center">
      <div className="w-20 h-20 rounded-full bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
        <UserPlus size={32} />
      </div>
      <div>
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-2">{tripData.name}</h2>
        <p className="text-slate-500 dark:text-slate-400 max-w-sm">Encara no ets en aquest grup. Uneix-t'hi per veure les despeses.</p>
      </div>
      <div className="flex flex-col gap-3 w-full max-w-xs">
        <Button fullWidth loading={isJoining} onClick={() => join(tripData.id)} className="h-12">Unir-me</Button>
        <Button fullWidth variant="secondary" onClick={onReturnHome} className="h-12">Tornar a l'inici</Button>
      </div>

      {pendingChoice && (
        <JoinIdentityModal
          tripName={pendingChoice.tripName}
          guests={pendingChoice.guests}
          onClose={cancelJoin}
          onChoose={(guestId) => join(pendingChoice.tripId, { guestId })}
        />
      )}
    </div>
  );
}
