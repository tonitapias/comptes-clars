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
        className="h-11 pl-4 pr-9 rounded-full bg-white dark:bg-cacau border-2 border-transparent text-sm font-bold outline-none appearance-none cursor-pointer transition-colors focus:border-cacau dark:focus:border-clar disabled:opacity-60 dark:[color-scheme:dark]"
      >
        {HEADCOUNT_OPTIONS.map(n => <option key={n} value={n}>{formatHeadcount(n)}</option>)}
      </select>
      <ChevronDown size={16} strokeWidth={2.5} className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    </span>
  );
}
