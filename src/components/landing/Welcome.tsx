// src/components/landing/Welcome.tsx
import React, { useState } from 'react';
import WelcomeExample from './WelcomeExample';

interface WelcomeProps {
  onCreateGroup: () => void;
  onSignIn: () => void;
  onJoin: (code: string) => void;
}

const focusRing = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary focus-visible:ring-offset-clar dark:focus-visible:ring-clar dark:focus-visible:ring-offset-cacau-dark';

/** Portada per a qui encara no ha entrat. */
export default function Welcome({ onCreateGroup, onSignIn, onJoin }: WelcomeProps) {
  const [code, setCode] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim()) onJoin(code.trim());
  };

  return (
    <div className="flex-1 flex flex-col bg-clar text-cacau dark:bg-cacau-dark dark:text-clar selection:bg-primary/30">
      <div className="w-full max-w-6xl mx-auto px-5 md:px-10">
        <nav className="flex items-center justify-between gap-3 py-4 whitespace-nowrap">
          <span className="flex items-center gap-2 font-display font-semibold text-sm tracking-tight">
            <img src="/logo.svg" alt="" width={32} height={32} />
            Comptes Clars
          </span>
          <button type="button" onClick={onSignIn} className={`h-11 px-2 -mr-2 rounded-lg font-bold underline underline-offset-4 decoration-2 decoration-primary dark:decoration-clar/50 hover:decoration-current ${focusRing}`}>
            Iniciar sessió
          </button>
        </nav>

        <main className="pt-8 pb-14">
          <h1 className="font-display tracking-[-0.03em] leading-[1.04] text-[10.1vw] md:text-[clamp(3.25rem,6.9vw,5.5rem)]">
            <span className="block font-[250]">
              <span className="whitespace-nowrap">Els comptes</span>{' '}
              <span className="whitespace-nowrap">del grup,</span>
            </span>{' '}
            <span className="block font-black"><span className="whitespace-nowrap">sempre clars.</span></span>
          </h1>

          <div className="mt-8 md:mt-10 grid grid-cols-1 gap-10 lg:gap-16 lg:grid-cols-[5fr_7fr] items-start">
            <div>
              <p className="text-lg md:text-xl leading-relaxed max-w-[34ch]">
                Apunta les despeses, reparteix-les com calgui i sàpigues en tot moment <span className="whitespace-nowrap">qui deu què a qui.</span>
              </p>

              <button type="button" onClick={onCreateGroup} className={`mt-7 h-14 px-8 w-full sm:w-auto rounded-full bg-cacau text-clar dark:bg-clar dark:text-cacau font-bold text-lg transition-transform active:scale-[0.98] hover:bg-cacau-dark dark:hover:bg-white ${focusRing}`}>
                Crea un grup
              </button>

              <form onSubmit={handleSubmit} className="mt-9 max-w-sm">
                <label htmlFor="welcome-code" className="block font-bold">T'han passat el codi d'un grup?</label>
                <div className="mt-2 flex gap-2">
                  <input
                    id="welcome-code"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    className="w-full min-w-0 flex-1 h-12 px-5 rounded-full bg-white dark:bg-cacau border-2 border-transparent font-semibold outline-none focus:border-primary dark:focus:border-clar"
                  />
                  <button type="submit" className={`h-12 px-6 rounded-full border-2 border-cacau dark:border-clar font-bold hover:bg-cacau hover:text-clar dark:hover:bg-clar dark:hover:text-cacau transition-colors ${focusRing}`}>
                    Entra-hi
                  </button>
                </div>
              </form>
            </div>

            <WelcomeExample />
          </div>
        </main>
      </div>
    </div>
  );
}
