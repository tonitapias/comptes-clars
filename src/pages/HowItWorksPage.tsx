import { ReactNode, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, ChevronDown, CircleCheck, Keyboard, Link2, Lock, LucideIcon, QrCode } from 'lucide-react';
import Avatar from '../components/Avatar';
import Button from '../components/Button';
import ThemeToggle from '../components/ThemeToggle';
import PaymentRow from '../components/trip/PaymentRow';
import { focusInside, focusRing, muted, navIcon } from '../components/styles';
import { calculateBalances, calculateSettlements } from '../services/billingService';
import { CURRENCIES } from '../utils/constants';
import { formatCurrency } from '../utils/formatters';
import { Expense, TripUser, toCents, unbrand } from '../types';

// Un sol sopar, de principi a fi. Els saldos i els pagaments els calcula el motor dels grups de debò.
const PEOPLE: TripUser[] = [{ id: 'berta', name: 'Berta' }, { id: 'marta', name: 'Marta' }, { id: 'laia', name: 'Laia' }];
const DINNER: Expense = { id: 'sopar', title: 'Sopar', payer: 'berta', amount: toCents(6000), category: 'food', involved: PEOPLE.map(p => p.id), date: '2027-01-01' };
const BALANCES = [...calculateBalances([DINNER], PEOPLE)].sort((a, b) => unbrand(b.amount) - unbrand(a.amount));
const SETTLEMENTS = calculateSettlements(BALANCES);
const EUR = CURRENCIES[0];
const byId = (id: string) => PEOPLE.find(p => p.id === id);

const row = 'flex items-center gap-3 p-3 rounded-[1.25rem] bg-clar/60 dark:bg-cacau-dark';

const INVITES: [LucideIcon, string, string][] = [
  [Link2, 'Enllaç', 'per enviar-lo al xat'],
  [QrCode, 'QR', 'per escanejar-lo si sou junts'],
  [Keyboard, 'Codi', "per escriure'l a l'inici"]
];

const GroupPiece = () => (
  <div>
    <p className="font-display font-bold text-xl sm:text-2xl leading-tight tracking-[-0.03em]">Cap de setmana a la Cerdanya</p>
    <ul className="mt-5 flex gap-5">
      {PEOPLE.map(p => (
        <li key={p.id} className="text-center">
          <Avatar name={p.name} size="lg" className="mx-auto" />
          <span className="mt-1.5 block font-bold leading-tight">{p.name}</span>
          {p.id === 'marta' && <span className={`block text-sm ${muted}`}>sense compte</span>}
        </li>
      ))}
    </ul>
    <ul className="mt-5 space-y-2">
      {INVITES.map(([Icon, name, use]) => (
        <li key={name} className={row}>
          <Icon size={20} strokeWidth={2.25} className="shrink-0" aria-hidden="true" />
          <p className="leading-snug"><span className="font-bold">{name}</span> <span className={muted}>{use}</span></p>
        </li>
      ))}
    </ul>
  </div>
);

const ExpensePiece = () => (
  <div>
    <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <span className="font-bold text-xl">Sopar</span>
      <span className="font-display font-black text-3xl sm:text-4xl tracking-[-0.05em] whitespace-nowrap">{formatCurrency(DINNER.amount, EUR)}</span>
    </p>
    <dl className="mt-5 space-y-2">
      <div className={row}>
        <dt className={`w-20 shrink-0 ${muted}`}>Ha pagat</dt>
        <dd className="flex items-center gap-2.5 font-bold"><Avatar name="Berta" size="sm" />Berta</dd>
      </div>
      <div className={row}>
        <dt className={`w-20 shrink-0 ${muted}`}>Entre</dt>
        <dd className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-bold">
          <span className="flex -space-x-2">{PEOPLE.map(p => <Avatar key={p.id} name={p.name} size="sm" />)}</span>
          {formatCurrency(toCents(unbrand(DINNER.amount) / PEOPLE.length), EUR)} cadascú
        </dd>
      </div>
    </dl>
  </div>
);

const BalancePiece = () => (
  <ul className="space-y-2">
    {BALANCES.map(b => {
      const isOwed = unbrand(b.amount) > 0, name = byId(b.userId)?.name ?? '';
      return (
        <li key={b.userId} className={row}>
          <Avatar name={name} size="lg" />
          <p className="flex-1 min-w-0"><span className="block font-bold leading-snug">{name}</span><span className={`block text-sm ${muted}`}>{isOwed ? 'Recupera' : 'Deu'}</span></p>
          <span className={`text-lg font-extrabold tabular-nums whitespace-nowrap ${isOwed ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-300'}`}>{isOwed ? '+' : ''}{formatCurrency(b.amount, EUR)}</span>
        </li>
      );
    })}
  </ul>
);

/** L'únic tros que es pot tocar: marcar els pagaments fins a quedar en pau. */
const SettlePiece = () => {
  const [done, setDone] = useState<string[]>([]);
  const isSettled = done.length === SETTLEMENTS.length;
  return (
    <div>
      <ul className="space-y-6">
        {SETTLEMENTS.map(s => {
          const isDone = done.includes(s.from);
          return (
            <li key={s.from}>
              <div className={`transition-opacity ${isDone ? 'opacity-40' : ''}`}><PaymentRow amount={s.amount} currency={EUR} fromUser={byId(s.from)} toUser={byId(s.to)} /></div>
              {isDone
                ? <p className="mt-3 h-12 flex items-center justify-center gap-2 font-bold text-emerald-700 dark:text-emerald-400"><Check size={20} strokeWidth={2.75} aria-hidden="true" />Liquidat</p>
                : <Button variant="secondary" fullWidth icon={CircleCheck} onClick={() => setDone([...done, s.from])} className="mt-3 h-12">Marcar com a liquidat</Button>}
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className={`mt-4 text-center ${isSettled ? 'font-display font-bold text-xl tracking-[-0.03em]' : `text-sm ${muted}`}`}>
        {isSettled ? 'Esteu en pau.' : 'Prova-ho: toca els botons.'}
      </p>
    </div>
  );
};

const PrivacyNote = () => (
  <p className="mt-4 flex gap-2.5 max-w-[38ch] leading-relaxed">
    <Lock size={18} strokeWidth={2.5} className="shrink-0 mt-1" aria-hidden="true" />
    <span>
      El teu correu només serveix per entrar: al grup no hi surt. I passa l'enllaç només a la gent del grup, perquè qui el té hi pot entrar.{' '}
      <Link to="/privacitat" className={`font-bold underline underline-offset-4 decoration-2 decoration-primary dark:decoration-clar/50 hover:decoration-current rounded ${focusRing}`}>Privacitat</Link>
    </span>
  </p>
);

const STEPS: { title: string; text: string; note?: ReactNode; piece: ReactNode }[] = [
  { title: "Registra't i crea el grup", text: "La primera vegada et registres, amb Google o amb un correu. Després poses nom al grup i convides la gent. Si algú no té compte, l'afegeixes tu.", note: <PrivacyNote />, piece: <GroupPiece /> },
  { title: 'Apunta qui ha pagat', text: 'La Berta ha pagat el sopar de tots tres. Ho pot apuntar ella o qualsevol del grup.', piece: <ExpensePiece /> },
  { title: 'Mira com esteu', text: 'A «Balanç» surt què ha de recuperar o de pagar cadascú. Es posa al dia sol amb cada despesa.', piece: <BalancePiece /> },
  { title: 'Passeu comptes', text: "«Saldar» diu qui paga a qui i ajunta els deutes perquè feu pocs pagaments. Pagueu-vos com vulgueu i després marqueu-ho: l'app no mou diners.", piece: <SettlePiece /> }
];

const QUESTIONS: [string, string][] = [
  ["Cal instal·lar l'app?", "No cal: s'obre al navegador i només necessites un compte. Si la vols a mà com les altres apps, obre el menú del navegador (a l'iPhone, «Compartir») i tria «Instal·lar» o «Afegir a la pantalla d'inici»."],
  ['I si veniu en parella o en família?', "Podeu ser un sol participant: a «Grup» trieu quantes persones sou. Cada nen és una persona més: dos adults i un nen són 3. Si en una despesa ha de pagar menys, canvieu-ho només en aquella, a «Parts»: per exemple, 2,5."],
  ['I si algú no té compte?', "A «Grup», afegeix-lo només amb el nom. Si més endavant hi entra amb el seu compte, tria el seu nom i es queda tot el que ja tenia apuntat."],
  ['I si algú deixa diners a un altre?', "Apunta-ho amb el botó «+» i la categoria «Transferència». Compta per saber qui deu què a qui, però no com a despesa del grup."],
  ['I si algú arriba més tard?', "Afegeix-lo quan vulguis. L'app avisa que no surt a les despeses anteriors i et deixa triar a quines sumar-lo."],
  ['Per què em toca pagar a aquesta persona?', "Perquè l'app ajunta els deutes de tothom i així feu menys pagaments. Potser pagues a algú diferent del que esperaves, però l'import que et toca és el mateix."],
  ["M'he equivocat. Ho puc canviar?", "Sí. Toca la despesa a la llista per canviar-la o eliminar-la. Un pagament ja marcat també es pot anul·lar."],
  ['Funciona sense connexió?', "Sí, per mirar el grup i apuntar despeses. S'envien soles quan torna la xarxa."]
];

const Steps = () => (
  <ol className="space-y-12 md:space-y-16">
    {STEPS.map(({ title, text, note, piece }, i) => (
      <li key={title} className="grid grid-cols-1 gap-6 md:gap-12 md:grid-cols-2 md:items-center">
        <div className="flex gap-4 sm:gap-5">
          <span aria-hidden="true" className="w-8 sm:w-10 shrink-0 font-display font-[250] text-5xl sm:text-6xl leading-[0.8] tracking-[-0.06em] text-indigo-500 dark:text-indigo-400">{i + 1}</span>
          <div>
            <h2 className="font-display font-bold text-xl sm:text-2xl leading-tight tracking-[-0.03em]">{title}</h2>
            <p className="mt-2.5 text-lg leading-relaxed max-w-[34ch]">{text}</p>
            {note}
          </div>
        </div>
        <div className="p-5 sm:p-7 rounded-[1.75rem] bg-white dark:bg-cacau">{piece}</div>
      </li>
    ))}
  </ol>
);

/** Tutorial públic: no demana sessió, així es pot enviar l'enllaç a algú que encara no té compte. */
export default function HowItWorksPage() {
  const navigate = useNavigate();
  const cameFromApp = useLocation().key !== 'default';
  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <main className="w-full max-w-5xl mx-auto px-5 md:px-10 pb-16 [--radi-boto:1.0625rem]">
      <div className="flex items-center justify-between py-4">
        <button type="button" onClick={() => (cameFromApp ? navigate(-1) : navigate('/'))} className={`h-11 -ml-2 px-2 inline-flex items-center gap-2 rounded-lg font-bold ${focusRing}`}>
          <ArrowLeft size={22} strokeWidth={2.25} aria-hidden="true" />{cameFromApp ? 'Tornar' : "Anar a l'inici"}
        </button>
        <ThemeToggle className={navIcon} />
      </div>

      <h1 className="mt-4 md:mt-6 font-display font-black text-[10vw] sm:text-6xl leading-none tracking-[-0.04em]">Com funciona</h1>
      <p className="mt-5 mb-12 md:mb-16 text-lg md:text-xl">Un sopar de 60 € entre tres, de principi a fi.</p>

      <Steps />

      <section className="mt-20 md:mt-28 max-w-2xl">
        <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-[-0.03em]">I si…?</h2>
        <div className="mt-5 border-t-2 border-cacau/15 dark:border-clar/15">
          {QUESTIONS.map(([question, answer]) => (
            <details key={question} className="group border-b-2 border-cacau/15 dark:border-clar/15">
              <summary className={`flex items-center justify-between gap-4 min-h-[3.75rem] py-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden font-bold text-lg leading-snug rounded-lg ${focusInside}`}>
                {question}<ChevronDown size={22} strokeWidth={2.25} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="pb-5 pr-8 text-lg leading-relaxed">{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <Link to="/" className={`mt-12 h-14 px-8 w-full sm:w-auto inline-flex items-center justify-center rounded-full bg-cacau text-clar dark:bg-clar dark:text-cacau font-bold text-lg ${focusRing}`}>Crea un grup</Link>
    </main>
  );
}
