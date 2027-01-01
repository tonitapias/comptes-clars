// src/components/ThemeToggle.tsx
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';

/** Botó per passar del mode clar al fosc. La preferència es desa al dispositiu. */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const label = isDark ? 'Activa el mode clar' : 'Activa el mode fosc';

  return (
    <button type="button" onClick={toggleTheme} aria-label={label} title={label}
      className={`w-11 h-11 shrink-0 flex items-center justify-center rounded-full transition-colors ${className}`}>
      {isDark ? <Sun size={20} strokeWidth={2.25} /> : <Moon size={20} strokeWidth={2.25} />}
    </button>
  );
}
