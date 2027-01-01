// src/components/trip/TripHeader.tsx
import { Settings, Users, Share2, FileText, History, ArrowLeft, TrendingDown, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import ThemeToggle from '../ThemeToggle';
import { focusRing, navIcon } from '../styles';
import { useTripMeta } from '../../context/TripContext';
import { formatCurrency } from '../../utils/formatters';
import { toCents } from '../../types';
import { BUSINESS_RULES } from '../../config/businessRules';

interface TripHeaderProps {
  displayedTotal: number;
  totalGroupSpending: number;
  userBalance: number;
  isFiltered: boolean;
  onOpenSettings: () => void;
  onOpenGroup: () => void;
  onExportPDF: () => void;
  onOpenShare: () => void;
  onOpenActivity: () => void;
}

// La lletra de la portada és ampla: com més xifres, més petita, perquè l'import no es talli.
const getTotalSize = (digits: string) => {
  if (digits.length <= 6) return 'text-[clamp(2.75rem,14.5vw,4.5rem)]';
  if (digits.length <= 8) return 'text-[clamp(2.1rem,11vw,4rem)]';
  if (digits.length <= 10) return 'text-[clamp(1.7rem,9vw,3.5rem)]';
  return 'text-[clamp(1.35rem,7vw,2.75rem)]';
};

const navButton = `${navIcon} bg-white dark:bg-cacau`;

export default function TripHeader({
  displayedTotal, 
  totalGroupSpending, 
  userBalance,
  isFiltered,
  onOpenSettings, onOpenGroup, onExportPDF, onOpenShare, onOpenActivity
}: TripHeaderProps) {
  
  const { tripData } = useTripMeta();
  
  if (!tripData) return null;

  const { name, currency } = tripData;

  // `userBalance` va en cèntims: mateix marge que la pestanya de Balanç.
  const isOwed = userBalance >= BUSINESS_RULES.SETTLED_TOLERANCE_MARGIN;
  const owes = userBalance <= -BUSINESS_RULES.SETTLED_TOLERANCE_MARGIN;

  const total = formatCurrency(toCents(isFiltered ? displayedTotal : totalGroupSpending), currency);
  const digits = total.replace(/[^0-9.,]/g, '');
  const BalanceIcon = isOwed ? TrendingUp : TrendingDown;

  const actions = [
    { icon: Users, label: 'Grup', onClick: onOpenGroup, color: 'bg-indigo-500' },
    { icon: History, label: 'Activitat', onClick: onOpenActivity, color: 'bg-orange-500' },
    { icon: FileText, label: 'PDF', onClick: onExportPDF, color: 'bg-sky-600' },
    { icon: Share2, label: 'Invitar', onClick: onOpenShare, color: 'bg-emerald-600' }
  ];

  return (
    <header className="pb-4">
      <nav className="flex items-center justify-between py-2">
        <Link to="/" aria-label="Tornar a l'inici" title="Tornar a l'inici" className={`w-11 h-11 -ml-2.5 flex items-center justify-center rounded-full transition-colors ${navIcon}`}>
          <ArrowLeft size={24} strokeWidth={2.25} />
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle className={navButton} />
          <button type="button" onClick={onOpenSettings} aria-label="Configuració del grup" title="Configuració del grup"
            className={`w-11 h-11 flex items-center justify-center rounded-full transition-colors ${navButton}`}>
            <Settings size={20} strokeWidth={2.25} />
          </button>
        </div>
      </nav>

      <section aria-label="Resum" className="px-5 py-5 sm:py-6 flex flex-col items-center text-center rounded-[2rem] bg-cacau dark:bg-cacau-light text-clar">
        <h1 className="font-bold leading-snug text-balance text-clar/90 [overflow-wrap:anywhere]">{name}</h1>

        <p className={`mt-2.5 flex items-start justify-center font-display font-black leading-none tracking-[-0.05em] whitespace-nowrap text-white ${getTotalSize(digits)}`}>
          <span className="sr-only">{total}</span>
          <span aria-hidden="true" className="mr-[0.3em] mt-[0.12em] text-[0.42em] font-bold text-clar/60">{currency.symbol}</span>
          <span aria-hidden="true">{digits}</span>
        </p>
        <p className="mt-1.5 text-sm text-clar/75">{isFiltered ? 'Total filtrat' : 'Despesa total'}</p>

        {(isOwed || owes) && (
          <p className={`mt-3.5 py-1.5 pl-1.5 pr-4 flex items-center gap-2.5 rounded-full ${isOwed ? 'bg-emerald-500/25' : 'bg-rose-500/25'}`}>
            <span className={`w-8 h-8 shrink-0 flex items-center justify-center rounded-full text-white ${isOwed ? 'bg-emerald-600' : 'bg-rose-500'}`}>
              <BalanceIcon size={18} strokeWidth={2.75} aria-hidden="true" />
            </span>
            <span className="flex flex-wrap items-baseline gap-x-2 max-[349px]:gap-x-1.5 max-[349px]:text-sm">
              <span>{isOwed ? 'Et deuen' : 'Has de pagar'}</span>
              <span className="text-lg min-[350px]:text-xl leading-tight font-extrabold text-white whitespace-nowrap">{formatCurrency(toCents(Math.abs(userBalance)), currency)}</span>
            </span>
          </p>
        )}
      </section>

      <div className="mt-4 px-1 sm:px-0 flex justify-between sm:justify-center sm:gap-8">
        {actions.map(({ icon: Icon, label, onClick, color }) => (
          <button key={label} type="button" onClick={onClick} className={`group w-[4.25rem] flex flex-col items-center gap-1 rounded-2xl ${focusRing}`}>
            <span className={`w-[3.25rem] h-[3.25rem] flex items-center justify-center rounded-full text-white transition-transform group-hover:scale-105 group-active:scale-95 ${color}`}>
              <Icon size={24} strokeWidth={2.25} aria-hidden="true" />
            </span>
            <span className="text-sm font-bold">{label}</span>
          </button>
        ))}
      </div>
    </header>
  );
}
