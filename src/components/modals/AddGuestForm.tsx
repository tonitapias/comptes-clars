import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import Button from '../Button';
import HeadcountSelect from './HeadcountSelect';

const MAX_NAME_LENGTH = 30; // El mateix límit que TripUserSchema

interface AddGuestFormProps {
  onAdd: (name: string, headcount: number) => Promise<boolean>;
}

export default function AddGuestForm({ onAdd }: AddGuestFormProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState('');
  const [headcount, setHeadcount] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isSubmitting) return;
    setIsSubmitting(true);
    const isAdded = await onAdd(name.trim(), headcount);
    setIsSubmitting(false);
    // El formulari queda obert: el més habitual és afegir-ne uns quants seguits.
    if (isAdded) {
      setName('');
      setHeadcount(1);
    }
  };

  if (!isOpen) {
    return (
      <Button type="button" variant="secondary" fullWidth icon={UserPlus} onClick={() => setIsOpen(true)} className="h-12 mb-4">
        Afegir participant
      </Button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mb-4 p-4 rounded-3xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-900/10 space-y-3">
      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        Per a qui encara no té compte. Quan entri amb l'enllaç, triarà el seu nom i no sortirà duplicat.
      </p>
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={MAX_NAME_LENGTH}
        autoFocus
        aria-label="Nom del participant"
        placeholder="Nom"
        className="w-full h-11 px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-800 dark:text-white outline-none focus:border-indigo-500"
      />
      <label className="flex items-center justify-between gap-3">
        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Quantes persones són?</span>
        <HeadcountSelect value={headcount} onChange={setHeadcount} disabled={isSubmitting} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="secondary" onClick={() => setIsOpen(false)} disabled={isSubmitting} className="h-11">Tancar</Button>
        <Button type="submit" loading={isSubmitting} disabled={!name.trim()} className="h-11">Afegir</Button>
      </div>
    </form>
  );
}
