import { useState, useEffect } from 'react';
import QRCode from 'react-qr-code';
import { Copy, Check, Trash2, Pencil, Unlink } from 'lucide-react';
import Modal from '../Modal';
import Avatar from '../Avatar';
import Button from '../Button';
import Segmented from '../Segmented';
import { field, iconButton } from '../styles';
import { TripUser } from '../../types';
import { ToastType } from '../Toast';
import { useTripMeta } from '../../context/TripContext';
import { TripService } from '../../services/tripService';
import AddGuestForm from './AddGuestForm';
import HeadcountSelect from './HeadcountSelect';
import { useHapticFeedback } from '../../hooks/useHapticFeedback';
import { LITERALS } from '../../constants/literals';
import { countPeople, formatHeadcount, getActiveUsers, getHeadcount } from '../../utils/participants';
import { canUnlinkAccount } from '../../utils/guests';

const TABS = [
  { id: 'members', label: 'Membres' },
  { id: 'share', label: 'Compartir' }
] as const;

interface GroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  showToast: (msg: string, type?: ToastType) => void;
  initialTab?: 'members' | 'share';
  removeMember: (targetUserId: string, targetUserName: string) => Promise<boolean>;
  updateHeadcount: (targetUserId: string, headcount: number) => Promise<boolean>;
  addGuest: (name: string, headcount: number) => Promise<boolean>;
  claimGuestProfile: (guestId: string) => Promise<boolean>;
  unlinkAccount: (userId: string) => Promise<boolean>;
}

export default function GroupModal({ isOpen, onClose, showToast, initialTab = 'members', removeMember, updateHeadcount, addGuest, claimGuestProfile, unlinkAccount }: GroupModalProps) {
  const { tripData, currentUser, isOffline } = useTripMeta();
  const { trigger } = useHapticFeedback();

  const [activeTab, setActiveTab] = useState<'members' | 'share'>(initialTab);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [tempName, setTempName] = useState('');
  // Valor triat mentre es desa, perquè el selector no torni enrere un instant.
  const [savingHeadcount, setSavingHeadcount] = useState<{ userId: string; value: number } | null>(null);

  // [FIX regles-dels-hooks]: aquest useEffect ha d'anar SEMPRE abans de qualsevol
  // "return" condicional — un return anterior el saltava mentre tripData encara
  // carregava, trencant l'ordre de hooks entre renders.
  useEffect(() => {
    if (isOpen) {
        setActiveTab(initialTab);
        setEditingUserId(null);
    }
  }, [isOpen, initialTab]);

  if (!tripData) return null;
  const shareUrl = `${window.location.origin}/?join=${tripData.id}`;

  const handleCopyCode = () => {
    trigger('success');
    navigator.clipboard.writeText(tripData.id);
    setCopiedCode(true);
    showToast("Codi copiat!", 'success');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyLink = () => {
    trigger('success');
    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    showToast("Enllaç copiat!", 'success');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleRemoveUser = async (userId: string, userName: string) => {
    trigger('medium');
    if (!window.confirm(`Segur que vols eliminar a ${userName} del grup?`)) return;
    setLoadingAction(userId);
    await removeMember(userId, userName);
    setLoadingAction(null);
  };

  const handleClaimUser = async (guest: TripUser) => {
    trigger('heavy'); 
    if (!window.confirm(`Ets ${guest.name} (${formatHeadcount(getHeadcount(guest))})? Et quedaràs aquesta fitxa amb les seves despeses, i la que tens ara desapareixerà del grup.`)) return;
    setLoadingAction(guest.id);
    await claimGuestProfile(guest.id);
    setLoadingAction(null);
  };

  const handleUnlink = async (target: TripUser, isMe: boolean) => {
    trigger('medium');
    const message = isMe
      ? `No ets ${target.name}? La fitxa i les despeses es queden al grup. Tu n'hauràs de tornar a entrar i triar qui ets.`
      : `Desvincular el compte de ${target.name}? La fitxa i les despeses es queden al grup. Aquesta persona hi haurà de tornar a entrar i triar qui és.`;
    if (!window.confirm(message)) return;
    setLoadingAction(target.id);
    const isUnlinked = await unlinkAccount(target.id);
    setLoadingAction(null);
    if (isUnlinked && isMe) onClose();
  };

  const handleSaveName = async () => {
    if (!editingUserId || !tempName.trim() || loadingAction) return;
    if (isOffline) {
      showToast(LITERALS.ERRORS.NETWORK, 'error');
      return;
    }
    trigger('success');
    setLoadingAction(editingUserId);
    try {
        await TripService.updateTripUserName(tripData.id, editingUserId, tempName.trim());
        showToast("Nom actualitzat", 'success');
        setEditingUserId(null);
    } catch {
        showToast("Error al canviar el nom", 'error');
    } finally {
        setLoadingAction(null);
    }
  };

  const handleHeadcountChange = async (userId: string, value: number) => {
    trigger('selection');
    setSavingHeadcount({ userId, value });
    await updateHeadcount(userId, value);
    setSavingHeadcount(null);
  };

  const activeUsers = getActiveUsers(tripData.users);
  const peopleCount = countPeople(tripData.users);
  const adminId = activeUsers.length > 0 ? activeUsers[0].id : null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Gestió del grup">
      <Segmented label="Gestió del grup" options={TABS} value={activeTab} onChange={(tab) => { trigger('light'); setActiveTab(tab); }} className="mb-6 bg-clar/60 dark:bg-cacau-dark" />

      {activeTab === 'share' ? (
        <div className="animate-fade-in">
          <div className="w-fit mx-auto p-4 rounded-[1.5rem] bg-white border-2 border-cacau">
            <QRCode value={shareUrl} size={168} fgColor="#34160e" />
          </div>

          <p className="mt-7 font-bold">Enllaç d'invitació</p>
          <p className="mt-2 px-4 py-3.5 rounded-2xl bg-clar/60 dark:bg-cacau-dark truncate">{shareUrl}</p>
          <Button type="button" fullWidth haptic="none" onClick={handleCopyLink} icon={copiedLink ? Check : undefined} className="mt-3 h-14">
            {copiedLink ? 'Copiat' : "Copiar l'enllaç"}
          </Button>

          <div className="mt-6 pt-5 flex items-center justify-between gap-3 border-t-2 border-cacau/10 dark:border-clar/10">
            <p className="min-w-0">
              <span className="block font-bold">Codi de grup</span>
              <span className="block font-display font-semibold text-xl tracking-tight [overflow-wrap:anywhere]">{tripData.id}</span>
            </p>
            <button type="button" onClick={handleCopyCode} aria-label="Copiar el codi" title="Copiar el codi" className={iconButton}>
              {copiedCode ? <Check size={22} strokeWidth={3} className="text-emerald-700 dark:text-emerald-400" /> : <Copy size={20} strokeWidth={2.25} />}
            </button>
          </div>
        </div>
      ) : (
        <div className="animate-fade-in">
          <p className="mb-4 font-bold">
            {activeUsers.length} {activeUsers.length === 1 ? 'participant' : 'participants'}
            {peopleCount > activeUsers.length && ` · ${formatHeadcount(peopleCount)}`}
          </p>
          
          <AddGuestForm onAdd={addGuest} />

          <ul className="mt-4 space-y-2">
            {activeUsers.map((u: TripUser) => {
              const isLinked = !!u.linkedUid;
              const isMe = !!currentUser && u.linkedUid === currentUser.uid;
              const unlinkLabel = isMe ? `No soc ${u.name}` : `Desvincular el compte de ${u.name}`;
              const status = [isLinked ? 'Verificat' : 'Convidat', u.id === adminId && 'Admin'].filter(Boolean).join(' · ');

              return (
                <li key={u.id} className="p-4 rounded-[1.5rem] bg-clar/60 dark:bg-cacau-dark">
                  {editingUserId === u.id ? (
                    <div className="flex items-center gap-2">
                      <input type="text" aria-label={`Nom de ${u.name}`} value={tempName} autoFocus onChange={(e) => setTempName(e.target.value)} className={`${field} !bg-white dark:!bg-cacau`} onKeyDown={(e) => { if (e.key === 'Enter') handleSaveName(); if (e.key === 'Escape') setEditingUserId(null); }} />
                      <button type="button" onClick={handleSaveName} disabled={!!loadingAction} aria-label="Desar el nom" title="Desar el nom" className={iconButton}><Check size={22} strokeWidth={3} /></button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      <Avatar name={u.name} photoUrl={u.photoUrl} size="md" />
                      <p className="flex-1 min-w-0">
                        <span className="block font-bold leading-snug [overflow-wrap:anywhere]">{u.name} {isMe && '(Tu)'}</span>
                        <span className="block text-sm text-content-muted">{status}</span>
                      </p>
                      <div className="flex shrink-0 -mr-2">
                        {(isMe || !isLinked) && (
                          <button type="button" onClick={() => { trigger('selection'); setEditingUserId(u.id); setTempName(u.name); }} aria-label={`Canviar el nom de ${u.name}`} title="Canviar el nom" className={iconButton}>
                            <Pencil size={18} strokeWidth={2.25} />
                          </button>
                        )}
                        {canUnlinkAccount(tripData, u, currentUser?.uid) && (
                          <button type="button" onClick={() => handleUnlink(u, isMe)} disabled={!!loadingAction} aria-label={unlinkLabel} title={unlinkLabel} className={iconButton}>
                            <Unlink size={18} strokeWidth={2.25} />
                          </button>
                        )}
                        {!isMe && (
                          <button type="button" onClick={() => handleRemoveUser(u.id, u.name)} disabled={!!loadingAction} aria-label={`Eliminar ${u.name} del grup`} title="Eliminar del grup" className={`${iconButton} hover:text-rose-700 dark:hover:text-rose-300`}>
                            <Trash2 size={18} strokeWidth={2.25} />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <label>
                      <span className="sr-only">Quantes persones són, {u.name}?</span>
                      <HeadcountSelect
                        value={savingHeadcount?.userId === u.id ? savingHeadcount.value : getHeadcount(u)}
                        onChange={(value) => handleHeadcountChange(u.id, value)}
                        disabled={!!savingHeadcount || !!loadingAction}
                      />
                    </label>
                    {!isLinked && currentUser && (
                      <Button type="button" variant="secondary" onClick={() => handleClaimUser(u)} disabled={!!loadingAction} className="h-11 px-4 text-sm">Soc jo</Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Modal>
  );
}