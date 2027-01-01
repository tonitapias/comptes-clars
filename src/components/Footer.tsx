// CORRECCIÓ 1: Eliminem 'import React' no utilitzat.
// Mantenim l'import del JSON. Si TS es queixa del mòdul, s'ha de resoldre a tsconfig.json (enabled resolveJsonModule), 
// però a nivell de codi font aquesta és la sintaxi correcta.
import pkg from '../../package.json'; 
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Footer() {
  const currentYear = new Date().getFullYear();
  const { pathname } = useLocation();
  const { user, authLoading } = useAuth();

  // A la portada, el peu té el mateix fons que la pàgina.
  const isWelcome = pathname === '/' && !authLoading && !user;
  const muted = isWelcome ? 'text-cacau/75 dark:text-clar/75' : 'text-slate-500 dark:text-slate-400';
  
  return (
    <footer className={`w-full py-6 text-center ${isWelcome ? 'bg-clar dark:bg-cacau-dark -mt-px relative' : 'mt-auto border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 backdrop-blur-sm'}`}>
      <div className="flex flex-col items-center justify-center gap-1">
        <p className={`text-xs font-medium ${muted}`}>
          Comptes Clars by <span className={`font-bold ${isWelcome ? 'text-cacau dark:text-clar' : 'text-indigo-600 dark:text-indigo-400'}`}>Toni</span>
        </p>
        <p className={`text-[10px] font-mono ${isWelcome ? 'text-cacau/75 dark:text-clar/75' : 'text-slate-400 dark:text-slate-600'}`}>
          v{pkg.version} • © {currentYear}
        </p>
        <Link to="/privacitat" className={`text-xs font-medium underline p-1 ${muted} ${isWelcome ? 'hover:text-cacau dark:hover:text-clar' : 'hover:text-indigo-600 dark:hover:text-indigo-400'}`}>
          Privacitat
        </Link>
      </div>
    </footer>
  );
}