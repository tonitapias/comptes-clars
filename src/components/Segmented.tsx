// src/components/Segmented.tsx
import { LucideIcon } from 'lucide-react';
import { focusInside, optionOff, optionOn } from './styles';

interface SegmentedProps<T extends string> {
  label: string;
  options: readonly { id: T; label: string; icon?: LucideIcon }[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}

/** Pestanyes dins d'una mateixa caixa. */
export default function Segmented<T extends string>({ label, options, value, onChange, className = '' }: SegmentedProps<T>) {
  return (
    <div role="tablist" aria-label={label} className={`flex gap-1 p-1 rounded-[1.125rem] ${className}`}>
      {options.map(({ id, label: text, icon: Icon }) => {
        const isActive = id === value;
        return (
          <button key={id} type="button" role="tab" aria-selected={isActive} onClick={() => onChange(id)}
            className={`flex-1 min-w-0 h-11 px-1 flex items-center justify-center gap-1.5 rounded-[0.875rem] text-sm sm:text-base font-bold transition-colors ${focusInside} ${isActive ? optionOn : optionOff}`}>
            {Icon && <Icon size={17} strokeWidth={2.25} className="shrink-0 hidden min-[350px]:block" aria-hidden="true" />}
            {text}
          </button>
        );
      })}
    </div>
  );
}
