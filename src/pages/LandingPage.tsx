// src/pages/LandingPage.tsx
import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Loader2, LogOut, AlertTriangle } from 'lucide-react';
import { signOut, User } from 'firebase/auth';

import { auth } from '../config/firebase';
import { TripService } from '../services/tripService';
import { CURRENCIES } from '../utils/constants';
import { TripData, TripUser } from '../types';
import Modal from '../components/Modal';
import Avatar from '../components/Avatar';
import Button from '../components/Button';
import { useToast } from '../components/Toast';

// COMPONENTS
import ThemeToggle from '../components/ThemeToggle';
import Brand from '../components/landing/Brand';
import Welcome from '../components/landing/Welcome';
import TripCard from '../components/landing/TripCard';
import { navIcon } from '../components/landing/styles';
import AuthForm from '../components/auth/AuthForm';
import JoinIdentityModal from '../components/modals/JoinIdentityModal';
import { useJoinTrip } from '../hooks/useJoinTrip';

// UTILITATS PER AL CÀLCUL DEL BALANÇ (MANTENIR RISC ZERO)
import { calculateBalances, canUserLeaveTrip } from '../services/billingService';
import { isUserOwner } from '../hooks/useTripMutations';
import { BUSINESS_RULES } from '../config/businessRules';

// --- TIPUS ---
type ActionState = 'idle' | 'creating' | 'joining';

interface LandingPageProps {
  user: User | null;
}

export default function LandingPage({ user }: LandingPageProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const inviteCode = searchParams.get('join');
  const { toast, showToast } = useToast();

  const [myTrips, setMyTrips] = useState<TripData[]>([]);
  const [loadingTrips, setLoadingTrips] = useState(false);
  const [actionState, setActionState] = useState<ActionState>('idle');

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Estat per al Modal de Confirmació
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    tripId: string;
    tripName: string;
    internalUserId?: string;
  }>({ isOpen: false, tripId: '', tripName: '' });
  const [isLeaving, setIsLeaving] = useState(false);

  const [inputValue, setInputValue] = useState('');
  const [creatorName, setCreatorName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [greeting, setGreeting] = useState('Hola');

  const { join, cancelJoin, isJoining, pendingChoice } = useJoinTrip({
    user,
    onJoined: (tripId) => {
      setSearchParams({});
      showToast("T'has unit al projecte correctament!", "success");
      navigate(`/trip/${tripId}`);
    },
    onError: (message) => showToast(message, "error")
  });

  // Lògica de salutació
  useEffect(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 14) setGreeting('Bon dia');
    else if (hour >= 14 && hour < 21) setGreeting('Bona tarda');
    else setGreeting('Bona nit');
  }, []);

  useEffect(() => {
    if (actionState === 'creating' && user?.displayName) {
        setCreatorName(user.displayName.split(' ')[0]);
    }
  }, [actionState, user]);

  // Recuperació de viatges
  useEffect(() => {
    async function fetchMyTrips() {
      if (!user) {
          setMyTrips([]);
          return;
      }
      setLoadingTrips(true);
      try {
        const trips = await TripService.getUserTrips(user.uid);
        trips.sort((a, b) => {
            const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return dateB - dateA;
        });
        setMyTrips(trips);
      } catch (e) {
          console.error("Error carregant viatges:", e);
          showToast("Error carregant els teus projectes", "error");
      } finally {
          setLoadingTrips(false);
      }
    }
    fetchMyTrips();
  }, [user, showToast]);

  // Unió automàtica via link
  useEffect(() => {
    if (!inviteCode) return;
    if (user) {
      setIsAuthModalOpen(false);
      join(inviteCode);
    } else {
      setIsAuthModalOpen(true);
    }
  }, [user, inviteCode, join]);

  // Portada: encara no hi ha sessió. Només es desa què volia fer i s'obre l'accés;
  // en entrar, es continua des d'aquí.
  const handleWelcomeCreate = () => {
    setActionState('creating');
    setIsAuthModalOpen(true);
  };

  const handleWelcomeSignIn = () => {
    setActionState('idle');
    setIsAuthModalOpen(true);
  };

  const handleWelcomeJoin = (code: string) => {
    setActionState('idle');
    setSearchParams({ join: code });
    setIsAuthModalOpen(true);
  };

  const handleQuickAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    if (actionState === 'joining' && user) {
        await join(inputValue.trim());
    } else if (actionState === 'creating' && user) {
        setIsSubmitting(true);
        try {
            const newId = Math.random().toString(36).substring(2, 9);

            const newTripUser: TripUser = {
                id: crypto.randomUUID(),
                name: creatorName.trim() || user.displayName?.split(' ')[0] || 'Admin',
                isAuth: true,
                linkedUid: user.uid,
                isDeleted: false,
                photoUrl: user.photoURL || null
            };

            const newTrip: TripData = {
                id: newId,
                name: inputValue,
                users: [newTripUser],
                expenses: [],
                currency: CURRENCIES[0],
                createdAt: new Date().toISOString(),
                memberUids: [user.uid]
            };

            await TripService.createTrip(newTrip);
            showToast("Projecte creat correctament!", "success");
            navigate(`/trip/${newId}`);
        } catch (err) {
            console.error(err);
            showToast("No s'ha pogut crear el projecte", "error");
        } finally { setIsSubmitting(false); }
    }
  };

  const requestLeaveTrip = (e: React.MouseEvent, tripId: string, internalUserId: string | undefined, tripName: string) => {
    e.stopPropagation();
    setConfirmModal({
        isOpen: true,
        tripId,
        tripName,
        internalUserId
    });
  };

  const confirmLeaveTrip = async () => {
    if (!confirmModal.tripId || !user) return;

    setIsLeaving(true);

    try {
        const targetTrip = myTrips.find(t => t.id === confirmModal.tripId);
        if (targetTrip) {

            const isOwner = isUserOwner(targetTrip, user.uid);
            const activeUsers = targetTrip.users.filter(u => !u.isDeleted).length;

            if (isOwner && activeUsers <= 1) {
                showToast("Ets l'últim membre actiu. Entra al projecte i elimina'l des de la configuració.", "warning");
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
                setIsLeaving(false);
                return;
            }

            const realExpenses = await TripService.getTripExpenses(confirmModal.tripId);
            const realPayments = await TripService.getTripPayments(confirmModal.tripId);

            // [FIX ARQUITECTURA]: Fusionem i DEDUPLIQUEM els pagaments respectant el seu ID.
            // Això evita que les liquidacions recents es comptin el doble durant el càlcul de sortida.
            const rawPayments = [...(targetTrip.payments || []), ...realPayments];
            const allPayments = Array.from(new Map(rawPayments.map(p => [p.id, p])).values());

            const balances = calculateBalances(realExpenses, targetTrip.users, allPayments);

            // Mateix marge que a dins del viatge (BUSINESS_RULES.MAX_LEAVE_BALANCE_MARGIN):
            // abans hi havia un "10" clavat aquí que no coincidia amb la resta de l'app.
            if (!canUserLeaveTrip(confirmModal.internalUserId, balances, BUSINESS_RULES.MAX_LEAVE_BALANCE_MARGIN)) {
                showToast("No pots sortir d'un viatge si tens deutes pendents o et deuen diners.", "error");
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
                setIsLeaving(false);
                return;
            }
        }

        if (confirmModal.internalUserId) {
            await TripService.leaveTrip(confirmModal.tripId, confirmModal.internalUserId);
        }

        setMyTrips(prev => prev.filter(t => t.id !== confirmModal.tripId));
        showToast(`Has sortit de "${confirmModal.tripName}"`, "success");
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
    } catch (err) {
        console.error("Error al sortir:", err);
        showToast("Error al sortir del grup. Torna-ho a provar.", "error");
    } finally {
        setIsLeaving(false);
    }
  };

  const userName = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Usuari';

  if (isJoining) return <div className="min-h-screen flex items-center justify-center bg-clar dark:bg-cacau-dark"><Loader2 className="animate-spin text-primary dark:text-indigo-400 w-10 h-10"/></div>;

  return (
    <>
      {toast}

      {!user ? (
        <Welcome onCreateGroup={handleWelcomeCreate} onSignIn={handleWelcomeSignIn} onJoin={handleWelcomeJoin} />
      ) : (
      <div className="flex-1 flex flex-col bg-clar text-cacau dark:bg-cacau-dark dark:text-clar selection:bg-primary/30">
        <div className="w-full max-w-6xl mx-auto px-5 md:px-10">
          <nav className="flex items-center justify-between gap-3 py-4 whitespace-nowrap">
            <Brand />
            <div className="flex items-center gap-1">
              <ThemeToggle className={navIcon} />
              <span className="flex items-center gap-2 mx-1 min-w-0">
                <Avatar name={userName} photoUrl={user.photoURL} size="sm" className="border-cacau/10 dark:border-clar/20" />
                <span className="hidden sm:block font-bold truncate max-w-[12rem]">{userName}</span>
              </span>
              <button type="button" onClick={() => { signOut(auth).then(() => window.location.reload()); }} aria-label="Tancar sessió" title="Tancar sessió"
                className={`w-11 h-11 -mr-2 shrink-0 flex items-center justify-center rounded-full transition-colors ${navIcon}`}>
                <LogOut size={20} strokeWidth={2.25}/>
              </button>
            </div>
          </nav>

          <main className="pt-8 pb-14 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-10 md:mb-12">
              <h1 className="font-display tracking-[-0.03em] leading-[1.06] text-[9vw] md:text-[clamp(2.75rem,5vw,4rem)] [overflow-wrap:anywhere]">
                <span className="block font-[250]">{greeting},</span>{' '}
                <span className="block font-black">{userName}.</span>
              </h1>
              <div className="flex gap-2 sm:gap-3 whitespace-nowrap">
                {actionState === 'idle' ? (
                  <>
                    <Button variant="ink" haptic="light" onClick={() => setActionState('creating')} icon={Plus} className="h-14 px-4 min-[375px]:px-6 flex-1 sm:flex-none !rounded-full">
                      Nou projecte
                    </Button>
                    <Button variant="inkOutline" onClick={() => setActionState('joining')} className="h-14 px-4 min-[375px]:px-6 flex-1 sm:flex-none !rounded-full">
                      Tinc codi
                    </Button>
                  </>
                ) : (
                  <Button variant="inkOutline" onClick={() => { setActionState('idle'); setInputValue(''); }} className="h-14 px-6 !rounded-full">
                    Cancel·lar
                  </Button>
                )}
              </div>
            </div>

            {actionState !== 'idle' && (
              // Bloc fosc en tots dos modes: la classe «dark» fa que els controls de dins s'hi adaptin.
              <form onSubmit={handleQuickAction} className="dark mb-10 p-6 md:p-10 rounded-[1.75rem] bg-cacau text-clar animate-slide-up">
                <label htmlFor="home-action" className="block font-display font-medium text-xl lg:text-2xl tracking-tight">
                  {actionState === 'creating' ? 'Com es diu el projecte?' : "Quin codi t'han passat?"}
                </label>
                <div className="mt-5 flex gap-2 sm:gap-3">
                  <input
                    id="home-action"
                    autoFocus
                    type="text"
                    autoComplete="off"
                    className="w-full min-w-0 flex-1 h-14 px-6 rounded-full bg-clar text-cacau text-lg font-bold outline-none border-2 border-transparent focus:border-indigo-400 placeholder:text-cacau/50 placeholder:font-normal"
                    placeholder={actionState === 'creating' ? "Ex: Sopar Estiu" : "XXX-YYY-ZZZ"}
                    value={inputValue}
                    onChange={e => setInputValue(e.target.value)}
                  />
                  <Button type="submit" variant="ink" haptic="light" disabled={!inputValue || isSubmitting} loading={isSubmitting} className="h-14 px-6 sm:px-8 !rounded-full">
                    {actionState === 'creating' ? 'Crear' : 'Entrar'}
                  </Button>
                </div>
              </form>
            )}

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
              {loadingTrips ? (
                [1,2,3].map(i => <div key={i} className="h-44 rounded-[1.75rem] bg-white/60 dark:bg-cacau animate-pulse" />)
              ) : myTrips.length > 0 ? (
                myTrips.map(trip => (
                  <TripCard
                    key={trip.id}
                    trip={trip}
                    currentUser={user}
                    onNavigate={(id) => navigate(`/trip/${id}`)}
                    onLeave={requestLeaveTrip}
                  />
                ))
              ) : (
                <div className="col-span-full py-16 px-6 text-center rounded-[1.75rem] border-2 border-dashed border-cacau/25 dark:border-clar/25">
                  <h2 className="font-display font-medium text-xl tracking-tight">Encara no tens projectes</h2>
                  <p className="mt-3 max-w-xs mx-auto">Crea el primer o uneix-te a un amb el codi per començar.</p>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
      )}

      <Modal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} title="Accés">
        <AuthForm onClose={() => setIsAuthModalOpen(false)} />
      </Modal>

      {pendingChoice && (
        <JoinIdentityModal
          tripName={pendingChoice.tripName}
          guests={pendingChoice.guests}
          onClose={() => { cancelJoin(); setSearchParams({}); }}
          onChoose={(guestId) => join(pendingChoice.tripId, { guestId })}
        />
      )}

      <Modal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
        title="Sortir del projecte"
      >
        <div className="p-4 space-y-6">
            <div className="bg-rose-50 dark:bg-rose-900/20 p-4 rounded-2xl flex gap-4 border border-rose-100 dark:border-rose-900/30">
                <div className="bg-white dark:bg-rose-950 p-2 rounded-xl h-fit shadow-sm">
                    <AlertTriangle className="text-rose-500" size={24} />
                </div>
                <div className="space-y-1">
                    <h4 className="font-bold text-rose-700 dark:text-rose-300">Estàs segur?</h4>
                    <p className="text-sm text-rose-600/80 dark:text-rose-400 leading-relaxed">
                        Estàs a punt de sortir de <strong>"{confirmModal.tripName}"</strong>. Si encara tens deutes pendents, hauràs de resoldre'ls abans o contactar amb l'administrador.
                    </p>
                </div>
            </div>

            <div className="flex gap-3 pt-2">
                <Button
                    variant="secondary"
                    fullWidth
                    className="h-12"
                    onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                >
                    Cancel·la
                </Button>
                <Button
                    variant="danger"
                    fullWidth
                    className="h-12"
                    loading={isLeaving}
                    onClick={confirmLeaveTrip}
                >
                    Sí, vull sortir
                </Button>
            </div>
        </div>
      </Modal>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
      `}</style>
    </>
  );
}
