import { describe, it, expect, vi, afterEach } from 'vitest';
import { getPendingIds, onLateWriteError, waitForSync } from './pendingWrites';

const deferred = () => {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
};

describe('waitForSync', () => {
  afterEach(() => vi.restoreAllMocks());

  it('confirma quan el servidor contesta a temps', async () => {
    await expect(waitForSync(Promise.resolve(), 50)).resolves.toBe('synced');
  });

  it('propaga el rebuig del servidor en lloc de donar-lo per bo', async () => {
    await expect(waitForSync(Promise.reject(new Error('permission-denied')), 50)).rejects.toThrow('permission-denied');
  });

  it('no es queda esperant si el servidor no contesta mai (sense connexió)', async () => {
    await expect(waitForSync(deferred().promise, 0)).resolves.toBe('pending');
  });

  it('avisa si un canvi pendent acaba rebutjat, i només mentre algú escolta', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const listener = vi.fn();
    const unsubscribe = onLateWriteError(listener);
    const error = new Error('permission-denied');

    const first = deferred();
    await waitForSync(first.promise, 0);
    first.reject(error);
    await vi.waitFor(() => expect(listener).toHaveBeenCalledWith(error));

    unsubscribe();
    const second = deferred();
    await waitForSync(second.promise, 0);
    second.reject(error);
    await new Promise(r => setTimeout(r, 5));
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('getPendingIds', () => {
  const doc = (id: string, hasPendingWrites: boolean) => ({ id, metadata: { hasPendingWrites } });

  it('només inclou el que el servidor encara no ha confirmat', () => {
    expect([...getPendingIds([doc('a', true), doc('b', false), doc('c', true)], new Set())]).toEqual(['a', 'c']);
  });

  it('retorna el mateix conjunt si no ha canviat res', () => {
    const previous = new Set(['a']);
    expect(getPendingIds([doc('a', true), doc('b', false)], previous)).toBe(previous);
  });

  it('detecta un canvi encara que el nombre de pendents sigui el mateix', () => {
    expect([...getPendingIds([doc('a', false), doc('b', true)], new Set(['a']))]).toEqual(['b']);
    expect(getPendingIds([doc('a', false)], new Set(['a'])).size).toBe(0);
  });
});
