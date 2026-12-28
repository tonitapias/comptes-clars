import { ChevronDown } from 'lucide-react';
import { BUSINESS_RULES } from '../../config/businessRules';
import { formatHeadcount } from '../../utils/participants';

const HEADCOUNT_OPTIONS = Array.from({ length: BUSINESS_RULES.MAX_HEADCOUNT }, (_, i) => i + 1);

interface HeadcountSelectProps {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export default function HeadcountSelect({ value, onChange, disabled }: HeadcountSelectProps) {
  return (
    <span className="relative shrink-0">
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        disabled={disabled}
        className="h-10 pl-3 pr-8 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-200 outline-none appearance-none cursor-pointer focus:border-indigo-500 disabled:opacity-60"
      >
        {HEADCOUNT_OPTIONS.map(n => <option key={n} value={n}>{formatHeadcount(n)}</option>)}
      </select>
      <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
    </span>
  );
}
