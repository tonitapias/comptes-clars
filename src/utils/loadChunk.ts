// src/utils/loadChunk.ts

const RELOADED_FROM_KEY = 'reloadedFromBuild';

// A l'app compilada, l'adreça d'aquest fitxer porta l'empremta de la versió
// (index-XXXX.js): canvia a cada publicació.
const CURRENT_BUILD = import.meta.url;

let isReloading = false;

/** Recarrega un sol cop per versió. Retorna `false` si no s'ha de recarregar. */
const reloadOnce = (): boolean => {
  if (isReloading) return true;
  // Sense xarxa, recarregar podria deixar la pantalla en blanc.
  if (!navigator.onLine) return false;

  try {
    if (sessionStorage.getItem(RELOADED_FROM_KEY) === CURRENT_BUILD) return false;
    sessionStorage.setItem(RELOADED_FROM_KEY, CURRENT_BUILD);
  } catch {
    // Si no es pot recordar que ja s'ha recarregat, es podria recarregar sense fi.
    return false;
  }

  isReloading = true;
  window.location.reload();
  return true;
};

/**
 * Embolcalla els `import()` que es fan a demanda.
 *
 * En publicar una versió, els fitxers de l'anterior desapareixen del servidor i de la
 * memòria cau. Qui encara la té oberta no pot carregar cap pantalla nova: recarregar
 * li porta la versió actual. Si així tampoc es pot, l'error arriba a l'ErrorBoundary.
 */
export const loadChunk = async <T>(load: () => Promise<T>): Promise<T> => {
  try {
    return await load();
  } catch (error) {
    if (!reloadOnce()) throw error;
    // No es resol mai: es queda el «Carregant...» fins que la pàgina es recarrega.
    return new Promise<T>(() => {});
  }
};
