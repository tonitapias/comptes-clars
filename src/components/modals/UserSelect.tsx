import { ChevronDown } from 'lucide-react';
import { TripUser, UserId } from '../../types';
import { field } from '../styles';

interface UserSelectProps {
  label: string;
  users: TripUser[];
  /** Buit mentre no s'ha triat ningú. */
  value: UserId;
  onChange: (userId: UserId) => void;
}

/** Desplegable per triar una persona del grup. */
export default function UserSelect({ label, users, value, onChange }: UserSelectProps) {
  return (
    <label className="block min-w-0">
      <span className="font-bold">{label}</span>
      <span className="mt-2 block relative">
        <select value={value} onChange={(e) => onChange(e.target.value)} className={`${field} pr-9 appearance-none cursor-pointer truncate`}>
          {!value && <option value="" disabled>Tria…</option>}
          {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
        <ChevronDown size={18} strokeWidth={2.5} aria-hidden="true" className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      </span>
    </label>
  );
}
