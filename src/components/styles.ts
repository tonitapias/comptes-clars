// src/components/styles.ts
// Peces d'estil que es repeteixen a la portada, a l'inici, als grups i a les finestres.

/** Marc de focus sobre el fons de la pàgina. */
export const focusRing = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary focus-visible:ring-offset-clar dark:focus-visible:ring-clar dark:focus-visible:ring-offset-cacau-dark';

/** Marc de focus dins de targetes i finestres. */
export const focusInside = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:focus-visible:ring-clar';

/** Botó d'icona de la capçalera. */
export const navIcon = `hover:bg-cacau/10 dark:hover:bg-clar/10 ${focusRing}`;

/** Botó rodó d'icona, de 44 px perquè s'encerti amb el dit. */
export const iconButton = `w-11 h-11 shrink-0 flex items-center justify-center rounded-full transition-colors hover:bg-cacau/10 dark:hover:bg-clar/10 disabled:opacity-50 ${focusInside}`;

/** Text secundari. */
export const muted = 'text-cacau/75 dark:text-clar/75';

/** Camp per escriure o triar, dins d'una finestra. */
export const field = 'w-full h-12 px-4 rounded-2xl bg-clar/60 dark:bg-cacau-dark border-2 border-transparent font-bold outline-none transition-colors focus:border-cacau dark:focus:border-clar placeholder:font-normal placeholder:text-cacau/70 dark:placeholder:text-clar/70 dark:[color-scheme:dark]';

/** Opció seleccionada o no (categories, divises, pestanyes…). */
export const optionOn = 'bg-cacau text-clar dark:bg-clar dark:text-cacau';
export const optionOff = 'text-cacau/75 dark:text-clar/75 hover:text-cacau dark:hover:text-clar';
