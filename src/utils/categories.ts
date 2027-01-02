import { CategoryId } from '../types';
import { CATEGORIES } from './constants';

/**
 * Categoria amb què s'ha de mostrar i desar una despesa. «Totes» (`all`) només serveix per
 * filtrar, però fins a la 2.6.0 s'hi desaven les despeses a què no se'n triava cap.
 */
export const toExpenseCategory = (category: string | undefined): CategoryId =>
  CATEGORIES.find(c => c.id === category && c.id !== 'all')?.id ?? 'other';
