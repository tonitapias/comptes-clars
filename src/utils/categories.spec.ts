import { describe, it, expect } from 'vitest';
import { toExpenseCategory } from './categories';
import { CATEGORIES } from './constants';

describe('toExpenseCategory', () => {
  it('respecta la categoria triada', () => {
    const real = CATEGORIES.map(c => c.id).filter(id => id !== 'all');
    expect(real.map(toExpenseCategory)).toEqual(real);
  });

  it('posa «Altres» si no se n\'ha triat cap', () => {
    expect(toExpenseCategory(undefined)).toBe('other');
    expect(toExpenseCategory('')).toBe('other');
  });

  it('les despeses que es van desar com a «Totes» passen a ser «Altres»', () => {
    expect(toExpenseCategory('all')).toBe('other');
  });

  it('una categoria que l\'app no coneix també és «Altres»', () => {
    expect(toExpenseCategory('dinar')).toBe('other');
  });
});
