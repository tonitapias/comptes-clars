// CORRECCIÓ 1: Eliminem 'import React' no utilitzat.
// Mantenim l'import del JSON. Si TS es queixa del mòdul, s'ha de resoldre a tsconfig.json (enabled resolveJsonModule), 
// però a nivell de codi font aquesta és la sintaxi correcta.
import pkg from '../../package.json'; 
import { Link } from 'react-router-dom';

export function Footer() {
  const currentYear = new Date().getFullYear();
  const muted = 'text-cacau/75 dark:text-clar/75';
  
  return (
    <footer className="w-full py-6 text-center bg-clar dark:bg-cacau-dark -mt-px relative">
      <div className="flex flex-col items-center justify-center gap-1">
        <p className={`text-xs font-medium ${muted}`}>
          Comptes Clars
        </p>
        <p className={`text-[10px] font-mono ${muted}`}>
          v{pkg.version} • © {currentYear}
        </p>
        <p className="flex gap-3">
          <Link to="/com-funciona" className={`text-xs font-medium underline p-1 ${muted} hover:text-cacau dark:hover:text-clar`}>Com funciona</Link>
          <Link to="/privacitat" className={`text-xs font-medium underline p-1 ${muted} hover:text-cacau dark:hover:text-clar`}>Privacitat</Link>
        </p>
      </div>
    </footer>
  );
}