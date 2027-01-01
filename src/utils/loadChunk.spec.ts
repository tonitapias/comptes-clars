// src/utils/loadChunk.spec.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const reload = vi.fn();
const missingFile = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'));

/** Cada càrrega de pàgina torna a executar el mòdul; el sessionStorage es conserva. */
const openPage = async () => {
  vi.resetModules();
  return (await import('./loadChunk')).loadChunk;
};

const settlesSoon = (promise: Promise<unknown>) =>
  Promise.race([
    promise.then(() => 'resolta', () => 'error'),
    new Promise<string>(resolve => setTimeout(() => resolve('esperant'), 20))
  ]);

describe('loadChunk', () => {
  let stored: Map<string, string>;

  beforeEach(() => {
    stored = new Map();
    reload.mockClear();
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('window', { location: { reload } });
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => { stored.set(key, value); }
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('retorna el mòdul i no recarrega si tot va bé', async () => {
    const loadChunk = await openPage();
    await expect(loadChunk(() => Promise.resolve('pantalla'))).resolves.toBe('pantalla');
    expect(reload).not.toHaveBeenCalled();
  });

  it('recarrega i no mostra cap error si falta un fitxer', async () => {
    const loadChunk = await openPage();
    expect(await settlesSoon(loadChunk(missingFile))).toBe('esperant');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('recarrega un sol cop encara que fallin dos fitxers alhora', async () => {
    const loadChunk = await openPage();
    const results = await Promise.all([settlesSoon(loadChunk(missingFile)), settlesSoon(loadChunk(missingFile))]);
    expect(results).toEqual(['esperant', 'esperant']);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('mostra l\'error si després de recarregar torna a fallar amb la mateixa versió', async () => {
    await settlesSoon((await openPage())(missingFile));
    const loadChunk = await openPage();
    await expect(loadChunk(missingFile)).rejects.toThrow('Failed to fetch');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('torna a recarregar si l\'última recàrrega era d\'una versió anterior', async () => {
    stored.set('reloadedFromBuild', 'https://exemple.test/assets/index-antic.js');
    await settlesSoon((await openPage())(missingFile));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('sense xarxa no recarrega', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const loadChunk = await openPage();
    await expect(loadChunk(missingFile)).rejects.toThrow('Failed to fetch');
    expect(reload).not.toHaveBeenCalled();
  });

  it('no recarrega si el navegador no deixa recordar-ho', async () => {
    vi.stubGlobal('sessionStorage', { getItem: () => { throw new Error('SecurityError'); } });
    const loadChunk = await openPage();
    await expect(loadChunk(missingFile)).rejects.toThrow('Failed to fetch');
    expect(reload).not.toHaveBeenCalled();
  });
});
