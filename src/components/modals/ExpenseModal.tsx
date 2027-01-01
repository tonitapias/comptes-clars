import React, { useState, useEffect, useRef } from 'react';
import { Check, Trash2, X, Plus, Minus } from 'lucide-react';
import Modal from '../Modal';
import Button from '../Button';
import { CATEGORIES } from '../../utils/constants';
import { TripUser, Currency, Expense, toCents } from '../../types';
import { SplitMode, parseSplitInput } from '../../utils/splitForm';
import { formatHeadcount, getHeadcount } from '../../utils/participants';
import { LITERALS } from '../../constants/literals';
import { ToastType } from '../Toast';
import { useExpenseForm } from '../../hooks/useExpenseForm';
import { useTripDispatch, useTripMeta } from '../../context/TripContext'; // <-- CANVI
import { getDefaultPayerId } from '../../utils/guests';
import { formatCurrency, formatMoney } from '../../utils/formatters';
import { useHapticFeedback } from '../../hooks/useHapticFeedback';
import { isTransfer as isTransferExpense } from '../../utils/expenseParticipants';
import Segmented from '../Segmented';
import TransferFields from './TransferFields';
import UserSelect from './UserSelect';
import { field, focusInside, iconButton, optionOff, optionOn } from '../styles';

const SPLIT_MODES: { id: SplitMode; label: string }[] = [
  { id: 'equal', label: 'Equitatiu' },
  { id: 'exact', label: 'Exacte' },
  { id: 'shares', label: 'Parts' },
  { id: 'percent', label: '%' }
];

const getAmountFontSize = (value: string) => {
  const len = value.length;
  if (len > 8) return 'text-[min(1.75rem,6.5vw)]';
  if (len > 6) return 'text-[min(2.25rem,8.5vw)]';
  if (len > 4) return 'text-[min(3rem,11vw)]';
  return 'text-6xl'; 
};

interface ExpenseModalProps {
  isOpen: boolean; onClose: () => void; initialData?: Expense | null; users: TripUser[]; currency: Currency; tripId: string; onDelete?: (id: string | number) => void; showToast: (msg: string, type?: ToastType) => void;
}

export default function ExpenseModal({ isOpen, onClose, initialData, users, currency, onDelete, showToast }: ExpenseModalProps) {
  const actions = useTripDispatch(); // <-- CANVI
  const { currentUser } = useTripMeta();
  const { trigger } = useHapticFeedback();
  const [isDeleting, setIsDeleting] = useState(false);

  const { formState, isTransfer, activeInputs, setters, logic, isSubmitting, exactSplitStats, percentSplitStats } = useExpenseForm({
    initialData: initialData || null, 
    users, 
    currency,
    defaultPayerId: getDefaultPayerId(users, currentUser?.uid),
    showToast, // [RISC ZERO]: Passem la funció al hook perquè pugui llançar el Toast taronja o d'error de validació elegant
    onSubmit: async (data) => {
      try {
        const expensePayload = data as unknown as Omit<Expense, 'id'>;
        const isEditing = Boolean(initialData?.id);
        const res = isEditing
          ? await actions.updateExpense(String(initialData?.id), expensePayload)
          : await actions.addExpense(expensePayload);

        // Les accions no llancen mai: retornen { success, error }. Si ha fallat,
        // deixem el formulari obert perquè no es perdi el que s'ha escrit.
        if (!res.success) {
          trigger('medium'); showToast(res.error || 'Error al guardar', 'error');
          return;
        }

        const successMsg = isEditing ? 'Canvis guardats' : data.category === 'transfer' ? 'Transferència apuntada' : 'Despesa creada';
        const isPending = res.data === 'pending';
        trigger('success');
        showToast(isPending ? `${successMsg} ${LITERALS.COMMON.OFFLINE_PENDING}` : successMsg, isPending ? 'warning' : 'success');
        onClose();
      } catch (error) {
        console.error(error); trigger('medium'); showToast('Error al guardar', 'error');
      }
    }
  });

  const isEqualMode = formState.splitMode === 'equal';
  const isPercentMode = formState.splitMode === 'percent';

  useEffect(() => { if (!isOpen) setIsDeleting(false); }, [isOpen]);

  // En triar «Transferència», el que falta per omplir queda per sota del que es veu en un mòbil.
  const transferFields = useRef<HTMLDivElement>(null);
  const wasTransfer = Boolean(initialData && isTransferExpense(initialData));
  useEffect(() => {
    if (isTransfer && !wasTransfer) transferFields.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [isTransfer, wasTransfer]);

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (/^\d*([.,]\d{0,2})?$/.test(val)) setters.setAmount(val);
  };

  // Avís del que falta o sobra per repartir (import en mode Exacte, punts en mode %)
  const splitWarning = (() => {
    if (exactSplitStats && !exactSplitStats.isFullyAllocated) {
      return { isOver: exactSplitStats.isOverAllocated, amount: formatMoney(toCents(Math.abs(exactSplitStats.remainderCents)), currency) };
    }
    if (percentSplitStats && !percentSplitStats.isComplete) {
      return { isOver: percentSplitStats.isOver, amount: `${Math.abs(percentSplitStats.remainder).toLocaleString('ca-ES')} %` };
    }
    return null;
  })();

  const isSplitInvalid = Boolean(exactSplitStats?.isOverAllocated || (percentSplitStats && !percentSplitStats.isComplete));
  const isReceiverMissing = isTransfer && !formState.receiver;

  const texts = isTransfer
    ? { title: initialData ? 'Editar transferència' : 'Nova transferència', concept: 'Motiu (opcional)', submit: isReceiverMissing ? 'Tria qui ho rep' : 'Apuntar la transferència' }
    : { title: initialData ? 'Editar despesa' : 'Nova despesa', concept: 'Què és aquesta despesa?', submit: 'Crear despesa' };

  // El camp fa l'amplada del que s'hi escriu, perquè la moneda quedi al costat de la xifra.
  const digits = formState.amount.replace(/\D/g, '').length || 1;
  const amountWidth = `calc(${digits + (formState.amount.length > digits ? 0.5 : 0)}ch + 0.15em)`;

  // Cada moneda al seu lloc: «12 €» però «$12».
  const isSymbolFirst = !/^\d/.test(formatCurrency(toCents(0), currency));
  const symbol = <span className="font-display font-[250] text-4xl text-clar/75">{currency.symbol}</span>;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={texts.title}>
      <form onSubmit={logic.handleSubmit} className="-mb-5">
        {/* Bloc fosc en tots dos modes, com els de la portada i l'inici */}
        <div className="px-5 pt-6 pb-5 rounded-[1.5rem] bg-cacau dark:bg-cacau-dark text-clar">
          <div className="h-16 flex items-center justify-center gap-2">
            {isSymbolFirst && symbol}
            <input type="text" inputMode="decimal" placeholder="0" aria-label="Import" required autoFocus={!initialData} value={formState.amount} onChange={handleAmountChange} style={{ width: amountWidth }}
              className={`min-w-0 max-w-full p-0 [field-sizing:content] supports-[field-sizing:content]:!w-auto bg-transparent border-none outline-none focus:ring-0 font-display font-black text-center tracking-tight placeholder:text-clar/50 ${getAmountFontSize(formState.amount)} ${exactSplitStats?.isOverAllocated ? 'text-rose-300' : ''}`} />
            {!isSymbolFirst && symbol}
          </div>
          <input type="text" placeholder={texts.concept} aria-label={texts.concept} required={!isTransfer} value={formState.title} onChange={(e) => setters.setTitle(e.target.value)}
            className="mt-3 w-full h-12 bg-transparent border-b-2 border-clar/25 focus:border-clar outline-none text-center text-lg font-bold transition-colors placeholder:font-normal placeholder:text-clar/75" />
        </div>

        <div className={`mt-6 grid gap-3 ${isTransfer ? '' : 'min-[350px]:grid-cols-2'}`}>
          {!isTransfer && <UserSelect label="Qui ha pagat" users={users} value={formState.payer} onChange={setters.setPayer} />}
          <label className="block min-w-0">
            <span className="font-bold">Data</span>
            <input type="date" value={formState.date.split('T')[0]} onChange={(e) => setters.setDate(e.target.value)} className={`mt-2 min-w-0 cursor-pointer ${field} !px-3`} />
          </label>
        </div>

        <div role="group" aria-labelledby="expense-category" className="mt-6">
          <p id="expense-category" className="font-bold">Categoria</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {CATEGORIES.filter(c => c.id !== 'all').map(cat => {
              const isSelected = formState.category === cat.id;
              return (
                <button key={cat.id} type="button" aria-pressed={isSelected} onClick={() => { trigger('light'); setters.setCategory(cat.id); }}
                  className={`h-11 pl-1.5 pr-3.5 flex items-center gap-2 rounded-full text-sm font-bold transition-colors ${focusInside} ${isSelected ? optionOn : `bg-clar/60 dark:bg-cacau-dark ${optionOff}`}`}>
                  <span className={`w-8 h-8 shrink-0 flex items-center justify-center rounded-full ${isSelected ? `${cat.barColor} text-white` : cat.color}`}>
                    <cat.icon size={17} strokeWidth={2.25} aria-hidden="true" />
                  </span>
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {isTransfer ? (
          <div ref={transferFields} className="mt-6 scroll-mb-24">
            <TransferFields amount={toCents(Math.round(parseSplitInput(formState.amount) * 100))} currency={currency} users={users}
              payerId={formState.payer} receiverId={formState.receiver} onPayerChange={setters.setPayer} onReceiverChange={setters.setReceiver} />
          </div>
        ) : (
          <div className="mt-6">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-bold">Repartiment</p>
              {splitWarning && (
                <p role="status" className={`text-sm font-bold ${splitWarning.isOver ? 'text-rose-700 dark:text-rose-300' : 'text-amber-800 dark:text-amber-300'}`}>
                  {splitWarning.isOver ? 'Sobren' : 'Falten'} <span className="tabular-nums">{splitWarning.amount}</span>
                </p>
              )}
            </div>

            <Segmented label="Com es reparteix" options={SPLIT_MODES} value={formState.splitMode} onChange={(mode) => { trigger('light'); setters.setSplitMode(mode); }} className="mt-2 bg-clar/60 dark:bg-cacau-dark" />

            <ul className="mt-3">
              {users.map(u => {
                const isIncluded = formState.involved.includes(u.id);
                const headcount = getHeadcount(u);
                const label = (
                  <span className={`min-w-0 ${isEqualMode && !isIncluded ? 'opacity-60' : ''}`}>
                    <span className="block font-bold leading-tight [overflow-wrap:anywhere]">{u.name}</span>
                    {headcount > 1 && <span className="block text-sm text-content-muted">{formatHeadcount(headcount)}</span>}
                  </span>
                );

                if (isEqualMode) {
                  return (
                    <li key={u.id}>
                      <button type="button" role="checkbox" aria-checked={isIncluded} onClick={() => { trigger('light'); logic.toggleInvolved(u.id); }} className={`w-full min-h-[3.25rem] px-2 py-1.5 flex items-center gap-3 rounded-2xl text-left hover:bg-clar/60 dark:hover:bg-cacau-dark transition-colors ${focusInside}`}>
                        <span className={`w-7 h-7 shrink-0 flex items-center justify-center rounded-full border-2 border-cacau dark:border-clar ${isIncluded ? optionOn : 'text-transparent'}`}>
                          <Check size={16} strokeWidth={4} />
                        </span>
                        {label}
                      </button>
                    </li>
                  );
                }

                const step = (delta: number) => { trigger('selection'); logic.handleDetailChange(u.id, Math.max(0, parseSplitInput(activeInputs[u.id]) + delta).toString()); };
                return (
                  <li key={u.id} className="min-h-[3.5rem] px-2 flex items-center justify-between gap-3">
                    {label}
                    {formState.splitMode === 'exact' ? (
                      <input type="text" inputMode="decimal" placeholder="0" aria-label={`Import de ${u.name}`} value={activeInputs[u.id] ?? ''} onChange={(e) => logic.handleDetailChange(u.id, e.target.value)}
                        className={`${field} !w-32 shrink-0 text-right tabular-nums ${exactSplitStats?.isOverAllocated && parseSplitInput(activeInputs[u.id]) > 0 ? '!border-rose-700 dark:!border-rose-300' : ''}`} />
                    ) : (
                      <div className="shrink-0 flex items-center rounded-full bg-clar/60 dark:bg-cacau-dark">
                        <button type="button" aria-label={`Menys per a ${u.name}`} onClick={() => step(-1)} className={iconButton}><Minus size={18} strokeWidth={2.5} /></button>
                        <span className="flex items-center">
                          <input type="number" inputMode="decimal" min="0" step="any" aria-label={`${isPercentMode ? 'Percentatge' : 'Parts'} de ${u.name}`} value={activeInputs[u.id] ?? ''} onChange={(e) => logic.handleDetailChange(u.id, e.target.value)}
                            className="w-12 h-11 p-0 text-center bg-transparent outline-none rounded-lg focus-visible:ring-2 focus-visible:ring-primary dark:focus-visible:ring-clar font-bold tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
                          {isPercentMode && <span className="text-sm font-bold">%</span>}
                        </span>
                        <button type="button" aria-label={`Més per a ${u.name}`} onClick={() => step(1)} className={iconButton}><Plus size={18} strokeWidth={2.5} /></button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Sempre a la vista: no cal baixar fins al final per desar */}
        <div className="sticky -bottom-5 z-10 -mx-5 mt-4 px-5 pt-3 pb-5 flex items-center gap-2 bg-surface-elevated border-t-2 border-cacau/10 dark:border-clar/10">
          {initialData && onDelete && (isDeleting ? (
            <>
              <Button type="button" variant="danger" onClick={() => initialData?.id && onDelete?.(initialData.id)} className="h-14 px-5">Confirmar</Button>
              <button type="button" onClick={() => setIsDeleting(false)} aria-label="No eliminar" title="No eliminar" className={iconButton}><X size={22} strokeWidth={2.25} /></button>
            </>
          ) : (
            <button type="button" onClick={() => setIsDeleting(true)} aria-label="Eliminar la despesa" title="Eliminar la despesa" className={`${iconButton} hover:text-rose-700 dark:hover:text-rose-300`}><Trash2 size={22} strokeWidth={2.25} /></button>
          ))}
          <Button type="submit" fullWidth className="h-14" loading={isSubmitting} haptic="success" disabled={isSplitInvalid || isReceiverMissing}>
            {initialData && !isReceiverMissing ? 'Guardar' : texts.submit}
          </Button>
        </div>
      </form>
    </Modal>
  );
}