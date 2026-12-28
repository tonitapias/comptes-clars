// src/hooks/useJoinTrip.ts
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { User } from 'firebase/auth';
import { JoinChoice, TripService } from '../services/tripService';
import { TripUser } from '../types';
import { parseAppError } from '../utils/errorHandler';
import { LITERALS } from '../constants/literals';

interface PendingChoice {
  tripId: string;
  tripName: string;
  guests: TripUser[];
}

interface UseJoinTripProps {
  user: User | null;
  onJoined: (tripId: string) => void;
  onError: (message: string) => void;
}

/**
 * Unir-se a un grup. Si hi ha convidats sense compte, deixa la unió en espera a
 * `pendingChoice` perquè la pantalla pregunti "Qui ets?" abans de crear cap fitxa.
 */
export function useJoinTrip({ user, onJoined, onError }: UseJoinTripProps) {
  const { t } = useTranslation();
  const [isJoining, setIsJoining] = useState(false);
  const [pendingChoice, setPendingChoice] = useState<PendingChoice | null>(null);

  // En refs perquè `join` sigui estable: s'executa des d'un efecte en obrir l'enllaç.
  const callbacks = useRef({ onJoined, onError });
  useEffect(() => { callbacks.current = { onJoined, onError }; });

  const join = useCallback(async (tripId: string, choice?: JoinChoice) => {
    if (!user) return;
    // Unir-se és una transacció: sense connexió es quedaria esperant en lloc de fallar.
    if (!navigator.onLine) {
      callbacks.current.onError(t('ERRORS.NETWORK', LITERALS.ERRORS.NETWORK));
      return;
    }
    setIsJoining(true);
    try {
      const result = await TripService.joinTrip(tripId, user, choice);
      if (result.status === 'choose') {
        setPendingChoice({ tripId, tripName: result.tripName, guests: result.guests });
        return;
      }
      setPendingChoice(null);
      callbacks.current.onJoined(tripId);
    } catch (error) {
      console.error('Error en unir-se al grup:', error);
      // Si algú altre s'acaba de quedar la fitxa, es torna a preguntar amb les que queden:
      // mai no s'entra com a nou sense que la persona ho hagi dit.
      const isGuestTaken = error instanceof Error && error.message === 'ERRORS.GUEST_NOT_AVAILABLE';
      setPendingChoice(current => (current && isGuestTaken
        ? { ...current, guests: current.guests.filter(g => g.id !== choice?.guestId) }
        : null));
      callbacks.current.onError(parseAppError(error, t));
    } finally {
      setIsJoining(false);
    }
  }, [user, t]);

  const cancelJoin = useCallback(() => setPendingChoice(null), []);

  return { join, cancelJoin, isJoining, pendingChoice };
}
