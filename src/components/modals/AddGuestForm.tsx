import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import Button from '../Button';
import HeadcountSelect from './HeadcountSelect';
import { field } from '../styles';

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
      <Button type="button" variant="secondary" fullWidth icon={UserPlus} onClick={() => setIsOpen(true)} className="h-12">
        Afegir participant
      </Button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="p-4 rounded-[1.5rem] border-2 border-cacau dark:border-clar space-y-3">
      <p className="text-sm leading-relaxed">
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
        className={field}
      />
      <label className="flex items-center justify-between gap-3">
        <span className="text-sm font-bold">Quantes persones són?</span>
        <HeadcountSelect value={headcount} onChange={setHeadcount} disabled={isSubmitting} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="secondary" onClick={() => setIsOpen(false)} disabled={isSubmitting} className="h-12">Tancar</Button>
        <Button type="submit" loading={isSubmitting} disabled={!name.trim()} className="h-12">Afegir</Button>
      </div>
    </form>
  );
}
