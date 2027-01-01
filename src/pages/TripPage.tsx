// src/pages/TripPage.tsx
import { useEffect, useMemo, useRef } from 'react'; 
import { Link, useParams } from 'react-router-dom';
import { Plus, Check, Loader2, Share2, Receipt, ChartPie, CircleCheck } from 'lucide-react';
import { User } from 'firebase/auth';

import Button from '../components/Button';
import Segmented from '../components/Segmented';
import Toast from '../components/Toast';
import TripHeader from '../components/trip/TripHeader';
import ExpensesList from '../components/trip/ExpensesList';
import BalancesView from '../components/trip/BalancesView';
import SettlementsView from '../components/trip/SettlementsView';
import TripModals from '../components/trip/TripModals'; 
import JoinTripScreen from '../components/trip/JoinTripScreen';
import MissingParticipantsNotice from '../components/trip/MissingParticipantsNotice';

import { TripProvider, useTripMeta, useTripExpenses } from '../context/TripContext'; 
import { useTripCalculations } from '../hooks/useTripCalculations';
import { useTripModals } from '../hooks/useTripModals';
import { useTripFilters } from '../hooks/useTripFilters';
import { useTripMutations } from '../hooks/useTripMutations';
import { CURRENCIES } from '../utils/constants';
import { getActiveUsers } from '../utils/participants';
import { focusRing, muted } from '../components/styles';
import { findMissingParticipants } from '../utils/expenseParticipants';
import { loadChunk } from '../utils/loadChunk';
import { CategoryId, unbrand } from '../types';

const TABS = [
  { id: 'expenses', label: 'Despeses', icon: Receipt },
  { id: 'balances', label: 'Balanç', icon: ChartPie },
  { id: 'settle', label: 'Saldar', icon: CircleCheck }
] as const;

interface TripPageProps {
  user: User | null;
}

export default function TripPageWrapper({ user }: TripPageProps) {
  const { tripId } = useParams<{ tripId: string }>();
  if (!tripId) return null; 
  
  return (
    <TripProvider tripId={tripId} currentUser={user}>
      <TripView />
    </TripProvider>
  );
}

function TripView() {
  const { tripData, loading, error, currentUser, isMember, needsToJoin, isMissing, isOffline } = useTripMeta();
  const { expenses } = useTripExpenses(); 

  const modals = useTripModals();
  const filters = useTripFilters();
  const { toast, clearToast, showToast, mutations } = useTripMutations();

  // FIX: Afegim tripData?.payments || [] com a tercer argument
  const { 
    filteredExpenses, balances, visibleBalances, categoryStats, settlements, 
    totalGroupSpending, displayedTotal, isSearching 
  } = useTripCalculations(
    expenses, 
    tripData?.users || [], 
    tripData?.payments || [], // <--- AFEGIT PERQUÈ ELS CÀLCULS RECONEGUIN LES LIQUIDACIONS
    filters.searchQuery, 
    filters.filterCategory
  );

  // Només un membre pot editar despeses: a un convidat l'avís no li serviria.
  const missingParticipants = useMemo(
    () => (isMember && tripData ? findMissingParticipants(expenses, tripData.users) : []),
    [isMember, tripData, expenses]
  );

  const wasOffline = useRef(isOffline);
  
  useEffect(() => {
    if (isOffline) {
      if (!loading) {
        showToast('Sense connexió a Internet. Els canvis es desaran aquí i se sincronitzaran després.', 'warning', Infinity);
        wasOffline.current = true;
      }
    } else if (wasOffline.current) {
      clearToast(); 
      showToast('Connexió recuperada', 'success');
      wasOffline.current = false;
    }
  }, [isOffline, loading, showToast, clearToast]);

  const userBalance = (() => {
    if (!currentUser || !tripData) return 0;
    // `u.id` és l'identificador intern dins del viatge; el compte va a `linkedUid`.
    const tripUser = tripData.users.find(u => u.linkedUid === currentUser.uid);
    if (!tripUser) return 0;
    const bal = balances.find(b => b.userId === tripUser.id);
    return bal ? unbrand(bal.amount) : 0;
  })();

  const handleCategorySelect = (categoryId: string) => {
    filters.setFilterCategory(categoryId as CategoryId);
    filters.setActiveTab('expenses');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSettings = () => modals.setSettingsOpen(true);
  const handleOpenMembers = () => modals.openGroupModal('members');
  const handleOpenShare = () => modals.openGroupModal('share');
  const handleOpenActivity = () => modals.setActivityOpen(true);
  const handleAddExpense = () => modals.openExpenseModal(null);
  const handleReturnHome = () => { window.location.href = '/'; };
  
  const handleExportPDF = async () => {
    if (!tripData) return;
    const { currency = CURRENCIES[0] } = tripData;
    // Import dinàmic: jsPDF només es descarrega quan l'usuari exporta de debò.
    const { generatePDF } = await loadChunk(() => import('../utils/exportPdf'));
    // Fixem que li passem `tripData.payments` just abans de `balances`
    generatePDF(tripData.name, expenses, tripData.payments || [], visibleBalances, settlements, tripData.users, currency.symbol);
  };

  const renderExpenses = () => {
    const people = getActiveUsers(tripData?.users || []).length;
    const hasCompany = people > 1;
    const isEmptyState = expenses.length === 0 && !filters.searchQuery && filters.filterCategory === 'all';
    
    if (isEmptyState) {
      return (
        <section className="mt-4">
          <h2 className="font-display font-bold text-2xl tracking-[-0.03em]">Comencem?</h2>
          <ol className="mt-4 space-y-3">
            {[
              { title: hasCompany ? `Ja sou ${people}` : 'Convida la gent', text: hasCompany ? 'Pots afegir més gent quan vulguis.' : "Passa'ls l'enllaç, el QR o el codi, o afegeix-los només amb el nom.", label: 'Convidar', icon: Share2, onClick: handleOpenShare, isDone: hasCompany, isNext: !hasCompany },
              { title: 'Apunta la primera despesa', text: "Qui l'ha pagada i entre qui es reparteix.", label: 'Afegir despesa', icon: Plus, onClick: handleAddExpense, isDone: false, isNext: hasCompany }
            ].map((step, i) => (
              <li key={step.label} className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 p-5 rounded-[1.5rem] bg-white dark:bg-cacau">
                <div className="flex-1 flex items-center gap-4">
                  <span aria-hidden="true" className={`w-11 h-11 shrink-0 flex items-center justify-center rounded-full font-display font-bold text-lg ${step.isDone ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300' : 'bg-clar dark:bg-cacau-dark'}`}>{step.isDone ? <Check size={22} strokeWidth={3} /> : i + 1}</span>
                  <p><span className="block font-bold text-lg leading-snug">{step.title}</span><span className={muted}>{step.text}</span></p>
                </div>
                <Button variant={step.isNext ? 'primary' : 'secondary'} icon={step.icon} onClick={step.onClick} className="h-12 px-5 self-start ml-[3.75rem] sm:self-auto sm:ml-0 sm:w-48">{step.label}</Button>
              </li>
            ))}
          </ol>
          <Link to="/com-funciona" className={`mt-4 h-11 px-1 inline-flex items-center rounded-lg font-bold underline underline-offset-4 decoration-2 decoration-primary dark:decoration-clar/50 hover:decoration-current ${focusRing}`}>Mira com funciona</Link>
        </section>
      );
    }

    return (
      <>
      <MissingParticipantsNotice missing={missingParticipants} onReview={modals.setMissingUserId} />
      <ExpensesList 
        expenses={filteredExpenses} searchQuery={filters.searchQuery} setSearchQuery={filters.setSearchQuery} 
        filterCategory={filters.filterCategory} setFilterCategory={filters.setFilterCategory} 
        onEdit={modals.openExpenseModal} onOpenPayment={modals.setOpenedPayment} isSearching={isSearching} 
      />
      </>
    );
  };

  const renderBalances = () => <BalancesView balances={visibleBalances} categoryStats={categoryStats} onFilterCategory={handleCategorySelect} />;
  const renderSettlements = () => <SettlementsView settlements={settlements} onSettle={modals.setSettleModalData} />;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-primary dark:text-indigo-400" size={40} />
      </div>
    );
  }

  if (error || !tripData) {
    const [title, text] = isMissing
      ? ["Aquest grup no existeix", "Potser l'han eliminat, o l'enllaç no s'ha copiat sencer."]
      : isOffline
        ? ["Ara no es pot obrir el grup", "Sense connexió només es poden obrir els grups que ja has vist en aquest dispositiu."]
        : ["No s'ha pogut obrir el grup", error || "Torna-ho a provar d'aquí a una estona."];

    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center gap-8 p-6 text-center">
        <div>
            <h1 className="font-display font-black text-3xl sm:text-4xl leading-[1.1] tracking-[-0.03em] text-balance">{title}</h1>
            <p className="mt-4 text-lg max-w-sm mx-auto text-balance">{text}</p>
        </div>
        <Button variant="secondary" onClick={handleReturnHome} className="h-14 px-8">Tornar a l'inici</Button>
      </div>
    );
  }

  if (needsToJoin && currentUser) {
    return (
      <>
        {toast && <Toast message={toast.msg} type={toast.type} duration={toast.duration} onClose={clearToast} />}
        <JoinTripScreen tripData={tripData} user={currentUser} showToast={showToast} onReturnHome={handleReturnHome} />
      </>
    );
  }

  return (
    <div className="flex-1 w-full max-w-3xl mx-auto px-5 [--radi-boto:1.0625rem]">
      {toast && <Toast message={toast.msg} type={toast.type} duration={toast.duration} onClose={clearToast} />}
      
      <TripHeader 
        displayedTotal={displayedTotal} totalGroupSpending={totalGroupSpending} userBalance={userBalance} 
        isFiltered={!!filters.searchQuery || filters.filterCategory !== 'all'}
        onOpenSettings={handleOpenSettings} onOpenGroup={handleOpenMembers} onExportPDF={handleExportPDF}
        onOpenShare={handleOpenShare} onOpenActivity={handleOpenActivity}
      />

      <main>
        <Segmented label="Seccions del grup" options={TABS} value={filters.activeTab} onChange={filters.setActiveTab} className="mb-5 bg-white dark:bg-cacau" />

        <div key={filters.activeTab} className="animate-fade-in">
          {filters.activeTab === 'expenses' && renderExpenses()}
          {filters.activeTab === 'balances' && renderBalances()}
          {filters.activeTab === 'settle' && renderSettlements()}
        </div>
      </main>
      
      {/* En pantalles amples queda fora de la columna i no tapa cap import */}
      <button type="button" onClick={handleAddExpense} aria-label="Afegir nova despesa" title="Afegir nova despesa"
        className="fixed z-50 bottom-6 right-5 md:right-[max(1.25rem,calc(50vw-27.75rem))] w-16 h-16 flex items-center justify-center rounded-full bg-cacau text-clar dark:bg-clar dark:text-cacau hover:bg-cacau-dark dark:hover:bg-white ring-4 ring-clar dark:ring-cacau-dark transition active:scale-95 focus:outline-none focus-visible:ring-primary dark:focus-visible:ring-indigo-400">
        <Plus size={30} strokeWidth={2.75} aria-hidden="true" />
      </button>
      
      <TripModals modals={modals} mutations={mutations} missingParticipants={missingParticipants} showToast={showToast} />
    </div>
  );
}