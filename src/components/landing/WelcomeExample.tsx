// src/components/landing/WelcomeExample.tsx
import { useEffect, useRef, useState } from 'react';
import { calculateBalances, calculateSettlements, calculateTotalSpending, getUserBalance } from '../../services/billingService';
import { Expense, MoneyCents, Settlement, TripUser, UserId, toCents, unbrand } from '../../types';

// Dades inventades. El que toca a cadascú i els pagaments no estan escrits enlloc:
// surten d'aquestes despeses, amb el mateix motor que fan servir els grups de debò.
const PEOPLE: TripUser[] = [
  { id: 'nil', name: 'Nil' },
  { id: 'laia', name: 'Laia' },
  { id: 'berta', name: 'Berta' },
  { id: 'pau', name: 'Pau' }
];

const expense = (title: string, payer: UserId, euros: number): Expense => ({
  id: title, title, payer, amount: toCents(euros * 100), category: 'other', involved: PEOPLE.map(p => p.id), date: '2027-01-01'
});
const EXPENSES = [expense('Benzina', 'nil', 40), expense('Casa', 'laia', 160), expense('Compra', 'berta', 60), expense('Sopar', 'pau', 140)];

const BALANCES = calculateBalances(EXPENSES, PEOPLE);
const SETTLEMENTS = calculateSettlements(BALANCES);
const EACH = toCents(unbrand(calculateTotalSpending(EXPENSES)) / PEOPLE.length);

const euros = (cents: number) => `${Math.abs(cents) / 100}\u00a0€`;
const nameOf = (id: UserId) => PEOPLE.find(p => p.id === id)?.name ?? '';

const STEPS = [
  'Cadascú ha pagat una cosa.',
  `A parts iguals, toca a ${euros(EACH)} per cap.`,
  `Amb ${SETTLEMENTS.length} pagaments, esteu en pau.`
];
const LAST_STEP = STEPS.length - 1;
const STEP_MS = 3000;

// --- DIBUIX (coordenades del viewBox) ---
const WIDTH = 492;
const HEIGHT = 304;
const FLOOR = 252;
const BODY = 108;
const LEFT: Record<UserId, number> = { nil: 0, laia: 120, berta: 264, pau: 384 };
const heightOf = (amount: MoneyCents) => unbrand(amount) * 0.0135;
const LEVEL = FLOOR - heightOf(EACH);

// L'últim pas: una fila per pagament. La fletxa fa el mateix gruix que el tros que es paga.
const ROW_GAP = 44;
const ARROW_LEFT = 132;
const ARROW_RIGHT = 372;
const ARROW_TIP = 30;
const ARROW_ROUND = 3;

const blue = 'text-indigo-400';
const fade = 'transition-opacity duration-300 motion-reduce:transition-none';
const shown = (isShown: boolean) => `${fade} ${isShown ? '' : 'opacity-0'}`;

function Person({ person, step, hasStarted }: { person: TripUser; step: number; hasStarted: boolean }) {
  const spent = EXPENSES.find(e => e.payer === person.id);
  const paid = spent?.amount ?? toCents(0);
  const balance = unbrand(getUserBalance(person.id, BALANCES));
  const isOwed = balance > 0;
  const height = heightOf(paid);
  const top = FLOOR - height;
  const block = <rect y={top} width={BODY} height={HEIGHT} rx={6} fill="currentColor" />;

  return (
    <g transform={`translate(${LEFT[person.id]} 0)`}>
      {/* El buit que falta fins a la ratlla */}
      <path d={`M1 ${FLOOR}V${LEVEL}M${BODY - 1} ${FLOOR}V${LEVEL}`} stroke="currentColor" strokeWidth={2} strokeDasharray="3 5" className={shown(step >= 1 && !isOwed)} />

      {/* La columna creix des de terra quan el dibuix es veu per primer cop */}
      <g clipPath="url(#welcome-floor)">
        <g className="transition-transform duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none"
          style={{ transform: `translateY(${hasStarted ? 0 : height}px)`, transitionDelay: `${PEOPLE.indexOf(person) * 90}ms` }}>
          {block}
          {/* En blau, els diners que han de canviar de mans: el que sobra per damunt de la ratlla */}
          <g clipPath="url(#welcome-above)" className={`${blue} ${shown(step >= 1)}`}>{block}</g>
          <text x={BODY / 2} y={top + 35} textAnchor="middle" className="fill-cacau font-display font-black text-[22px] tracking-tight">{euros(paid)}</text>
        </g>
      </g>

      <g textAnchor="middle" fill="currentColor">
        <text x={BODY / 2} y={top - 11} className={`font-bold text-[21px] ${isOwed ? blue : ''} ${shown(step >= 1)}`}>{isOwed ? '+' : '−'}{euros(balance)}</text>
        <text x={BODY / 2} y={FLOOR + 25} className="font-bold text-[20px]">{person.name}</text>
        <text x={BODY / 2} y={FLOOR + 47} className="text-[18px]">{spent?.title.toLowerCase()}</text>
      </g>
    </g>
  );
}

function Payment({ payment, y, isShown, delay }: { payment: Settlement; y: number; isShown: boolean; delay: number }) {
  const half = heightOf(payment.amount) / 2 - ARROW_ROUND;
  const after = (ms: number) => ({ transitionDelay: isShown ? `${delay + ms}ms` : '0ms' });

  return (
    <g transform={`translate(0 ${y})`} fill="currentColor" className="font-display font-black text-[28px] tracking-tight">
      <text y={10} className={shown(isShown)} style={after(0)}>{nameOf(payment.from)}</text>
      <path d={`M${ARROW_LEFT} ${-half}H${ARROW_RIGHT - ARROW_TIP}L${ARROW_RIGHT} 0L${ARROW_RIGHT - ARROW_TIP} ${half}H${ARROW_LEFT}Z`} stroke="currentColor" strokeWidth={ARROW_ROUND * 2} strokeLinejoin="round"
        className={`${blue} origin-left [transform-box:fill-box] transition-transform duration-500 ease-[cubic-bezier(0.65,0,0.2,1)] motion-reduce:transition-none ${isShown ? '' : 'scale-x-0'}`} style={after(150)} />
      <text x={(ARROW_LEFT + ARROW_RIGHT - ARROW_TIP / 2) / 2} y={12} textAnchor="middle" className={`fill-cacau text-[34px] ${shown(isShown)}`} style={after(500)}>{euros(payment.amount)}</text>
      <text x={ARROW_RIGHT + 16} y={10} className={shown(isShown)} style={after(550)}>{nameOf(payment.to)}</text>
    </g>
  );
}

export default function WelcomeExample() {
  const [step, setStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const figureRef = useRef<HTMLElement>(null);

  // Comença sol quan el dibuix ja es veu. Sense animacions, es mostra el resultat.
  useEffect(() => {
    const figure = figureRef.current;
    if (!figure) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      setHasStarted(true);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setStep(LAST_STEP);
      else setIsPlaying(true);
    }, { threshold: 0.35 });
    observer.observe(figure);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isPlaying || step === LAST_STEP) return;
    const timer = window.setTimeout(() => setStep(step + 1), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [isPlaying, step]);

  const goTo = (index: number) => {
    setIsPlaying(false);
    setHasStarted(true);
    setStep(index);
  };

  const description = [
    ...EXPENSES.map(e => `${nameOf(e.payer)} ha pagat ${euros(e.amount)} (${e.title.toLowerCase()})`),
    `toca a ${euros(EACH)} per cap`,
    ...SETTLEMENTS.map(s => `${nameOf(s.from)} paga ${euros(s.amount)} a ${nameOf(s.to)}`)
  ].join('; ');

  const isSettled = step === LAST_STEP;
  const rowHeights = SETTLEMENTS.map(s => heightOf(s.amount));
  const rowsHeight = rowHeights.reduce((sum, h) => sum + h + ROW_GAP, -ROW_GAP);
  const rowY = (index: number) => (HEIGHT - rowsHeight) / 2 + rowHeights.slice(0, index).reduce((sum, h) => sum + h + ROW_GAP, 0) + (rowHeights[index] ?? 0) / 2;

  return (
    <figure ref={figureRef} className="-mx-5 px-5 py-9 md:mx-0 md:p-7 lg:p-10 md:rounded-[1.75rem] bg-cacau text-clar">
      <figcaption className="mb-6 min-h-[2.6em] xl:min-h-0 font-display font-medium text-xl lg:text-2xl leading-[1.3] tracking-tight text-balance">{STEPS[step]}</figcaption>

      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="block w-full h-auto" role="img" aria-label={`Exemple. ${description}.`}>
        <clipPath id="welcome-floor"><rect width={WIDTH} height={FLOOR} /></clipPath>
        <clipPath id="welcome-above"><rect width={WIDTH} height={LEVEL} /></clipPath>

        <g className={shown(!isSettled)} style={{ transitionDelay: isSettled ? '0ms' : '200ms' }}>
          {PEOPLE.map(person => <Person key={person.id} person={person} step={step} hasStarted={hasStarted} />)}
          <g className={shown(step >= 1)}>
            <path d={`M0 ${LEVEL}H${WIDTH}`} stroke="currentColor" strokeWidth={2} />
            <text y={LEVEL - 11} fill="currentColor" className="font-bold text-[21px]">{euros(EACH)}</text>
          </g>
        </g>

        {SETTLEMENTS.map((payment, i) => (
          <Payment key={`${payment.from}-${payment.to}`} payment={payment} y={rowY(i)} isShown={isSettled} delay={300 + i * 500} />
        ))}
      </svg>

      <div role="group" aria-label="Passos de l'exemple" className="mt-4 -mb-4 flex gap-2">
        {STEPS.map((text, index) => {
          const isRunning = isPlaying && index === step && step !== LAST_STEP;
          const isFilled = index < step || (index === step && hasStarted);
          return (
            <button key={text} type="button" aria-label={`Pas ${index + 1}: ${text}`} aria-current={index === step ? 'step' : undefined} onClick={() => goTo(index)}
              className="group flex-1 h-11 flex items-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-clar">
              <span className="w-full h-1.5 rounded-full overflow-hidden bg-clar/25 group-hover:bg-clar/50 transition-colors">
                {/* Mentre avança sol, la barra s'omple al ritme del pas */}
                <span className={`block h-full bg-current origin-left ${isRunning ? 'animate-step-fill' : 'transition-transform duration-300 motion-reduce:transition-none'} ${isFilled ? '' : 'scale-x-0'}`} style={isRunning ? { animationDuration: `${STEP_MS}ms` } : undefined} />
              </span>
            </button>
          );
        })}
      </div>
    </figure>
  );
}
