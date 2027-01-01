// src/pages/PrivacyPage.tsx
import { ReactNode, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { LEGAL } from '../config/legal';

// Aquest text descriu el que fa el codi: si canvia quines dades es desen o qui les
// rep (un servei extern nou, per exemple), s'ha d'actualitzar alhora.

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-3">
    <h2 className="font-display font-semibold text-lg tracking-tight text-content-body">{title}</h2>
    {children}
  </section>
);

const ExternalLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="font-bold text-primary dark:text-indigo-400 underline">{children}</a>
);

const ContactEmail = () => LEGAL.CONTACT_EMAIL
  ? <a href={`mailto:${LEGAL.CONTACT_EMAIL}`} className="font-bold text-primary dark:text-indigo-400 underline [overflow-wrap:anywhere]">{LEGAL.CONTACT_EMAIL}</a>
  : <strong className="bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">[PENDENT: correu de contacte]</strong>;

export default function PrivacyPage() {
  // S'hi arriba des del peu de pàgina: sense això s'obriria pel final.
  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <main className="w-full max-w-2xl mx-auto px-5 py-8 md:py-12 space-y-8 text-sm leading-relaxed text-content-muted [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_strong]:text-content-body">
      <Link to="/" className="inline-flex items-center gap-2 font-bold text-content-muted hover:text-content-body">
        <ArrowLeft size={16} aria-hidden="true" /> Anar a l'inici
      </Link>

      <header className="space-y-3">
        <h1 className="font-display font-black text-3xl leading-tight tracking-tight text-content-body">Política de privacitat</h1>
        <p>
          Comptes Clars és un projecte personal i gratuït. Només desa el que necessita per portar els comptes
          d'un grup: no hi ha publicitat, no es fan estadístiques de visites i no es venen dades.
        </p>
        <p className="text-xs">Última actualització: {LEGAL.LAST_UPDATED}</p>
      </header>

      <Section title="Qui n'és responsable">
        <p><strong>{LEGAL.CONTROLLER_NAME}</strong>. Per a qualsevol dubte o petició: <ContactEmail />.</p>
      </Section>

      <Section title="Quines dades es desen">
        <ul>
          <li><strong>Del compte:</strong> el correu i el nom, que calen per entrar-hi. Si hi entres amb Google, també la foto de perfil. La contrasenya la gestiona Firebase, el servei de Google que fa funcionar l'accés, i ningú la pot llegir.</li>
          <li><strong>Dels grups:</strong> els noms i les fotos dels participants, quantes persones representa cadascú, les despeses, els pagaments i l'activitat (qui ha fet cada canvi i quan).</li>
          <li><strong>Tècniques:</strong> l'adreça IP i dades del navegador, que els proveïdors reben per servir la web i protegir-la d'abusos.</li>
        </ul>
        <p>Si surts en un grup sense tenir compte, el teu nom l'hi ha escrit algú del grup.</p>
        <p>L'app no demana dades bancàries, telèfons ni adreces. No els escriguis als títols de les despeses.</p>
      </Section>

      <Section title="Per a què es fan servir">
        <ul>
          <li><strong>Donar-te el servei:</strong> entrar al compte, compartir les despeses i calcular qui deu a qui (execució del servei que demanes, art. 6.1.b del RGPD).</li>
          <li><strong>Incloure als comptes qui no té compte a l'app</strong> i <strong>evitar usos abusius</strong> (interès legítim, art. 6.1.f del RGPD).</li>
        </ul>
        <p>No es prenen decisions automatitzades sobre ningú.</p>
      </Section>

      <Section title="Qui les pot veure">
        <ul>
          <li><strong>Els membres del grup:</strong> tot el que hi ha al grup. El teu correu no hi surt.</li>
          <li><strong>Qui tingui el codi o l'enllaç d'un grup</strong> i hagi entrat amb un compte: el nom del grup i els participants amb la foto. Si s'hi uneix, també la resta. Comparteix-lo només amb qui toqui.</li>
          <li><strong>El responsable de l'app:</strong> hi té accés tècnic, i només el fa servir per resoldre problemes o atendre peticions.</li>
          <li><strong>Google</strong> (Firebase i reCAPTCHA): desa els comptes i els grups i protegeix l'app. La base de dades dels grups és a Bèlgica.</li>
          <li><strong>Vercel:</strong> serveix la web. No hi ha les dades dels grups.</li>
        </ul>
        <p>
          Google i Vercel són empreses dels Estats Units i poden tractar-hi dades. L'accés als comptes, en concret, es
          gestiona des d'allà. Pots consultar les garanties que hi apliquen a <ExternalLink href="https://firebase.google.com/support/privacy">Firebase</ExternalLink> i <ExternalLink href="https://vercel.com/legal/privacy-policy">Vercel</ExternalLink>.
        </p>
      </Section>

      <Section title="Què es desa al teu dispositiu">
        <p>
          La sessió, les preferències i una còpia dels teus grups, perquè l'app funcioni sense connexió. Google reCAPTCHA
          també hi pot desar dades per distingir persones de robots. Tot això és necessari perquè l'app funcioni i sigui
          segura. Si fas servir un dispositiu compartit, tanca la sessió i esborra les dades del lloc web des del navegador.
        </p>
      </Section>

      <Section title="Quant de temps es conserven">
        <ul>
          <li><strong>Els grups:</strong> fins que qui els ha creat els elimina des de «Configuració». S'esborren per a tothom i no es poden recuperar.</li>
          <li><strong>El compte:</strong> fins que en demanes l'esborrat.</li>
          <li><strong>Si surts d'un grup,</strong> el teu nom i la foto hi continuen, perquè els altres puguin entendre els comptes. Pots demanar que es treguin.</li>
        </ul>
        <p>Google pot trigar fins a 180 dies a eliminar del tot les dades esborrades dels seus sistemes.</p>
      </Section>

      <Section title="Els teus drets">
        <p>
          Pots demanar veure les teves dades, corregir-les, esborrar-les, rebre'n una còpia, limitar-ne l'ús o oposar-t'hi.
          Escriu a <ContactEmail /> i tindràs resposta en un mes com a màxim. Per protegir-te, es pot demanar que
          confirmis que ets tu.
        </p>
        <p>
          Si demanes esborrar el compte, als grups on hi hagi despeses teves el teu nom se substitueix per un de genèric:
          així els saldos dels altres no canvien.
        </p>
        <p>Si creus que no s'han respectat els teus drets, pots reclamar a l'<ExternalLink href="https://www.aepd.es">Agència Espanyola de Protecció de Dades</ExternalLink>.</p>
      </Section>

      <Section title="Edat mínima">
        <p>Per crear un compte cal tenir 14 anys o més.</p>
      </Section>

      <Section title="Canvis">
        <p>Si canvia quines dades es desen o qui les rep, s'actualitzarà aquesta pàgina i la data de dalt.</p>
      </Section>
    </main>
  );
}
