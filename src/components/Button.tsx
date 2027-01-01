import React, { ReactNode, ButtonHTMLAttributes } from 'react';
import { Loader2, LucideIcon } from 'lucide-react';
// Importem el hook
import { useHapticFeedback } from '../hooks/useHapticFeedback';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children?: ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  loading?: boolean;
  icon?: LucideIcon;
  fullWidth?: boolean;
  haptic?: 'light' | 'medium' | 'heavy' | 'success' | 'none'; // Nova prop
}

const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'primary', 
  loading = false, 
  icon: Icon, 
  className = "", 
  disabled, 
  fullWidth = false,
  haptic, // Recuperem la prop
  onClick,
  ...props 
}) => {
  
  const { trigger } = useHapticFeedback();
  
  // Determinem el feedback per defecte segons la variant
  const defaultHaptic = variant === 'primary' ? 'light' : 'none';
  const hapticPattern = haptic || defaultHaptic;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!disabled && !loading && hapticPattern !== 'none') {
        trigger(hapticPattern);
    }
    onClick?.(e);
  };

  // Píndola a la portada i a l'inici; els grups i les finestres la fan més quadrada amb `--radi-boto`.
  const baseStyles = `
    relative font-bold rounded-[var(--radi-boto,9999px)] transition duration-200 
    flex items-center justify-center gap-2 select-none
    disabled:cursor-not-allowed
    focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary focus-visible:ring-offset-white dark:focus-visible:ring-clar dark:focus-visible:ring-offset-cacau-dark
    active:scale-[0.98] disabled:active:scale-100
  `;
  
  const widthStyles = fullWidth ? "w-full" : "";

  const variants = {
    primary: `
      bg-cacau text-clar hover:bg-cacau-dark
      dark:bg-clar dark:text-cacau dark:hover:bg-white
      disabled:bg-cacau/30 dark:disabled:bg-clar/30
    `,
    secondary: `
      border-2 border-cacau text-cacau hover:bg-cacau hover:text-clar
      dark:border-clar dark:text-clar dark:hover:bg-clar dark:hover:text-cacau
      disabled:opacity-50
    `,
    ghost: `
      hover:bg-cacau/10 dark:hover:bg-clar/10
      disabled:opacity-50
    `,
    danger: `
      bg-rose-700 text-white hover:bg-rose-800
      dark:bg-rose-300 dark:text-cacau dark:hover:bg-rose-200
      disabled:opacity-50
    `,
    success: `
      bg-emerald-700 text-white hover:bg-emerald-800
      dark:bg-emerald-400 dark:text-cacau dark:hover:bg-emerald-300
      disabled:opacity-50
    `
  };

  return (
    <button 
      className={`${baseStyles} ${variants[variant]} ${widthStyles} ${className}`} 
      disabled={disabled || loading}
      onClick={handleClick} // Utilitzem el nostre handler
      aria-busy={loading}
      {...props}
    >
      {loading ? (
        <Loader2 className="animate-spin" size={20} aria-label="Carregant" />
      ) : Icon ? (
        <Icon size={20} className="shrink-0" aria-hidden="true" />
      ) : null}
      
      {children && <span>{children}</span>}
    </button>
  );
};

export default Button;