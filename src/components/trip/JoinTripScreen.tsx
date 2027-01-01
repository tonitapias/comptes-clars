import { User } from 'firebase/auth';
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
    <div className="min-h-[80vh] w-full max-w-xl mx-auto flex flex-col items-center justify-center gap-8 p-6 text-center">
      <div>
        <h1 className="font-display font-black text-3xl sm:text-4xl leading-[1.1] tracking-[-0.03em] text-balance [overflow-wrap:anywhere]">{tripData.name}</h1>
        <p className="mt-4 text-lg max-w-sm mx-auto">Encara no ets en aquest grup. Uneix-t'hi per veure les despeses.</p>
      </div>
      <div className="flex flex-col gap-3 w-full max-w-xs">
        <Button fullWidth loading={isJoining} onClick={() => join(tripData.id)} className="h-14">Unir-me</Button>
        <Button fullWidth variant="secondary" onClick={onReturnHome} className="h-14">Tornar a l'inici</Button>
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
