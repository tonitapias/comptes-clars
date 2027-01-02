# 💸 Comptes Clars

Aplicació web per repartir les despeses d'un viatge, un sopar o qualsevol grup: apuntes qui ha pagat què i et diu qui ha de pagar a qui per quedar en pau. Funciona al mòbil i a l'ordinador, i es pot instal·lar com una app.

**👉 [comptes-clars.vercel.app](https://comptes-clars.vercel.app/)**

[![CI](https://github.com/tonitapias/comptes-clars/actions/workflows/ci.yml/badge.svg)](https://github.com/tonitapias/comptes-clars/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Firestore%20%2B%20Auth-FFCA28?logo=firebase&logoColor=black)
[![Llicència](https://img.shields.io/badge/Llic%C3%A8ncia-MIT-blue)](./LICENSE)

<p align="center">
  <img src="./public/captures/mobil-despeses.png" width="30%" alt="Llista de despeses d'un grup, amb el total i el que et toca pagar">
  <img src="./public/captures/mobil-balanc.png" width="30%" alt="Balanç: en què ha gastat el grup, amb una barra per categoria">
  <img src="./public/captures/mobil-saldar.png" width="30%" alt="Saldar: qui ha de pagar a qui i quant">
</p>

## Com s'utilitza

1. **Registra't i crea un grup.** Comença en euros; mentre no hi hagi despeses, als ajustos pots triar USD, GBP, JPY o MXN.
2. **Convida la gent** amb un enllaç, un codi QR o el codi del grup. Qui tingui el codi hi pot entrar, així que comparteix-lo només amb qui toqui.
3. **Apunta les despeses** a mesura que surtin.
4. **Obre «Saldar»** per veure els pagaments pendents i marca'ls quan estiguin fets.

A [Com funciona](https://comptes-clars.vercel.app/com-funciona) hi ha un exemple de principi a fi i les preguntes més habituals. Es pot veure sense compte.

## Què pot fer

### Participants

- **Gent sense compte.** A «Grup» pots afegir algú només amb el nom i ja surt a les despeses com a «Convidat».
- **Sense duplicats.** Quan un convidat entra amb el seu compte, l'app li pregunta «Qui ets?». Si tria el seu nom, es queda aquella mateixa fitxa amb les despeses i els pagaments que ja tenia. Si s'equivoca, es pot corregir amb «Soc jo» o desvinculant el compte.
- **Parelles i famílies.** Cada participant pot representar fins a 20 persones, i les despeses noves proposen el repartiment per persona.
- **Gent que arriba tard.** Si algú no surt a les despeses anteriors, l'app avisa i deixa triar a quines afegir-lo, ensenyant abans què li tocarà pagar.

Per exemple, una casa de 400 € per a en Toni, en Pere (que ve amb la parella) i la Marta:

| Participant | Persones | Li toca |
| --- | ---: | ---: |
| Toni | 1 | 100 € |
| Pere | 2 | 200 € |
| Marta | 1 | 100 € |

### Despeses

- **Quatre maneres de repartir:** a parts iguals, amb imports exactes, per parts o per percentatges, entre tothom o només entre alguns.
- **Qui apunta la despesa surt com a pagador.** Si l'ha pagada algú altre, només cal canviar-ho.
- **Entre qui es reparteix**, visible a cada despesa: «entre tots» o «entre 2 de 3».
- **En què s'ha gastat.** A «Balanç» hi ha una barra per categoria, que s'obre per veure'n les despeses. Les despeses sense categoria triada van a «Altres». A la llista es pot cercar i filtrar.
- **Diners entre participants.** Si algú en deixa o en torna a un altre, s'apunta com a «Transferència», amb qui paga i qui ho rep. Mou els saldos, però no compta com a despesa del grup.

### Saldar comptes

- **Pocs pagaments.** L'app agrupa els deutes i proposa, com a màxim, un pagament menys que participants. Els teus surten primer.
- **Pagaments fets.** Es marquen com a efectiu, Bizum, banc o altres. Queden a la llista de despeses, on es poden consultar i anul·lar.
- **Informe en PDF** amb el resum, els balanços, els pagaments pendents i el detall de cada moviment.

### El dia a dia

- **Sense connexió** pots consultar el grup i apuntar despeses. El que encara no ha arribat al servidor surt com a «Pendent d'enviar» i s'envia sol en tornar la xarxa. Unir-se a un grup o canviar-ne els participants sí que demana connexió.
- **En temps real:** els canvis dels altres apareixen sense recarregar.
- **Activitat:** queda anotat qui ha fet cada canvi i quan.
- **Accés** amb Google o amb correu i contrasenya.
- **Mode clar i fosc**, que es recorda a cada dispositiu, i algun *easter egg* amagat.

### Privacitat

- **Només el que cal.** Del compte es desen el nom, el correu i, si s'hi entra amb Google, la foto. Del grup, el que s'hi apunta.
- **El correu no surt als grups.** Els altres participants només veuen el nom i la foto.
- **Sense publicitat ni estadístiques de visites.**

Hi ha tot el detall a la [política de privacitat](https://comptes-clars.vercel.app/privacitat).

## Com està fet

| Peça | Tecnologia |
| --- | --- |
| Interfície | [React 19](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [React Router](https://reactrouter.com/), [Tailwind CSS](https://tailwindcss.com/), [Lucide](https://lucide.dev/) |
| Compilació i PWA | [Vite](https://vite.dev/), [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) |
| Dades i accés | [Cloud Firestore](https://firebase.google.com/docs/firestore), [Firebase Authentication](https://firebase.google.com/docs/auth), [App Check](https://firebase.google.com/docs/app-check) |
| Validació | [Zod](https://zod.dev/) |
| PDF | [jsPDF](https://github.com/parallax/jsPDF), [jspdf-autotable](https://github.com/simonbengtsson/jsPDF-AutoTable) |
| Textos | [i18next](https://www.i18next.com/) (de moment, només en català) |
| Proves | [Vitest](https://vitest.dev/), [rules-unit-testing](https://firebase.google.com/docs/rules/unit-tests), [ESLint](https://eslint.org/) |

Decisions que convé conèixer abans de tocar el codi:

- **Els diners són cèntims enters**, mai decimals. El tipus `MoneyCents` evita barrejar-los amb un número qualsevol, i els cèntims que sobren d'una divisió es reparteixen sempre igual.
- **Un participant no és un compte.** Cada fitxa té un `id` propi i, si la persona ha entrat, el seu compte a `linkedUid`. Per això un convidat pot connectar el compte sense que es mogui cap despesa.
- **Els canvis i la seva anotació a l'activitat es desen junts.** Tots els canvis de participants passen per `changeUsers`, que els fa en una transacció i els torna a provar si xoquen: així, dues persones alhora no es trepitgen ni es queden la mateixa fitxa.
- **Les regles de Firestore limiten l'accés als membres.** Només ells poden llegir i escriure les despeses. Qui s'uneix pot crear la seva fitxa o quedar-se la d'un convidat lliure, i res més. El grup només el pot eliminar qui n'és propietari. També rebutgen les dades mal formades.

Les dades de cada grup:

```text
artifacts/comptes-clars-v1/public/data/trips/trip_<codi>
├── (document)    # Nom, moneda, participants i membres
├── expenses/     # Despeses
├── payments/     # Pagaments ja fets
└── logs/         # Activitat
```

I el codi:

```text
src/
├── assets/       # Lletra dels títols i dels totals
├── components/   # Interfície: peces comunes, auth/, landing/, modals/ i trip/
├── config/       # Firebase, rutes de Firestore, regles de negoci i textos
├── constants/    # Textos de la interfície
├── context/      # Sessió i grup obert
├── hooks/        # Lectura en temps real, accions i formularis
├── pages/        # Portada i inici, grup, com funciona i privacitat
├── services/     # Motor de càlcul i escriptures a Firestore
├── types/        # Tipus de dades
└── utils/        # Repartiment, convidats, validació, formats i PDF

public/           # Icones i captures
firestore.rules   # Regles de seguretat
firestore-tests/  # Proves de les regles i de les escriptures de l'app
```

## Posar-lo en marxa

Cal [Node.js](https://nodejs.org/) (20.19 o posterior de la versió 20, o bé 22.12 o més nou) i un projecte de Firebase propi.

### 1. Descarrega'l

```bash
git clone https://github.com/tonitapias/comptes-clars.git
cd comptes-clars
npm install
```

### 2. Prepara Firebase

A la [consola de Firebase](https://console.firebase.google.com/), crea un projecte, activa-hi **Firestore Database** i **Authentication** (amb Google i amb correu i contrasenya) i registra-hi una app web.

Després crea el fitxer `.env.local` a l'arrel amb les dades d'aquesta app web. Fes servir aquest nom i no `.env`, que Git no ignora:

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=

# Opcionals
# App Check: clau de reCAPTCHA Enterprise. Només s'activa en producció.
VITE_RECAPTCHA_SITE_KEY=
```

Si vols fer servir App Check, crea la clau a Google Cloud (**Fraud Defense**, abans reCAPTCHA Enterprise) amb els teus dominis i registra-hi l'app web a la consola de Firebase, a **App Check → Apps**. No n'activis l'obligatorietat fins que hi vegis arribar peticions verificades: si no, ningú podria entrar.

### 3. Desplega les regles de seguretat

Indica sempre el teu projecte: el del repositori (`.firebaserc`) és el de l'app publicada.

```bash
npx firebase login
npx firebase deploy --only firestore:rules --project EL_TEU_PROJECTE_ID
```

### 4. Engega'l

```bash
npm run dev
```

S'obre a <http://localhost:5173>.

## Proves

| Ordre | Què comprova |
| --- | --- |
| `npm test -- --run` | Càlculs, repartiments i convidats |
| `npm run test:rules` | Regles de seguretat i escriptures de l'app, contra l'emulador de Firestore (cal Java 21 o posterior) |
| `npm run type-check` | Tipus |
| `npm run lint` | Estil i errors habituals |
| `npm run build` | Que es pot compilar |

[GitHub Actions](https://github.com/tonitapias/comptes-clars/actions) les passa totes a cada canvi a `main` i a cada *pull request*.

> A Windows, si `test:rules` diu que el port 8080 està ocupat, segurament l'emulador anterior s'ha quedat obert: tanca el procés `java.exe` que el fa servir.

## Publicar

L'app i les regles es publiquen per separat. Si un canvi necessita regles noves, **desplega primer les regles**: si no, l'app nova pot demanar permisos que el servidor encara no dona.

1. **Regles:** `npx firebase deploy --only firestore:rules`, amb `--project` si no és el projecte de l'app publicada.
2. **App:** Vercel la publica sola amb cada canvi a `main`.

Per publicar-ne una còpia teva, importa el repositori a [Vercel](https://vercel.com/) i afegeix-hi les mateixes variables d'entorn. Afegeix també el teu domini als dominis autoritzats de Firebase Authentication i posa a `src/config/legal.ts` les teves dades de contacte: són les que surten a la política de privacitat. El fitxer `vercel.json` ja porta la configuració de rutes i la capçalera que necessita l'accés amb Google.

## Contribuir

Les propostes són benvingudes: obre una [incidència](https://github.com/tonitapias/comptes-clars/issues) per comentar-ho o envia directament un *pull request*. Abans d'enviar-lo, passa les proves de la taula de dalt.

## Llicència

[MIT](./LICENSE) © 2026 [Toni Tapias](https://github.com/tonitapias)

La lletra [Unbounded](https://github.com/googlefonts/unbounded) té la seva pròpia llicència, la [SIL Open Font License 1.1](./src/assets/fonts/unbounded-OFL.txt).
