import { 
  Utensils, Car, Home, Beer, Plane, ShoppingBag, 
  Music, Banknote, HelpCircle, Ticket, Filter
} from 'lucide-react';
import { Category, Currency } from '../types';

// --- CONSTANTS DE DOMINI ---

export const SPLIT_TYPES = {
  EQUAL: 'equal',
  EXACT: 'exact',
  SHARES: 'shares',
} as const;

// --- DADES ESTÀTIQUES ---

export const CATEGORIES: Category[] = [
  { id: 'all', label: 'Totes', icon: Filter, color: 'bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300', barColor: 'bg-slate-400' },
  { id: 'food', label: 'Menjar', icon: Utensils, color: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300', barColor: 'bg-orange-500' },
  { id: 'transport', label: 'Transport', icon: Car, color: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300', barColor: 'bg-blue-500' },
  { id: 'home', label: 'Allotjament', icon: Home, color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300', barColor: 'bg-indigo-500' },
  { id: 'drinks', label: 'Festa', icon: Beer, color: 'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300', barColor: 'bg-purple-500' },
  { id: 'travel', label: 'Viatge', icon: Plane, color: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300', barColor: 'bg-sky-500' },
  { id: 'tickets', label: 'Entrades', icon: Ticket, color: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300', barColor: 'bg-rose-500' },
  { id: 'shopping', label: 'Compres', icon: ShoppingBag, color: 'bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-300', barColor: 'bg-pink-500' },
  { id: 'entertainment', label: 'Oci', icon: Music, color: 'bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300', barColor: 'bg-teal-500' },
  { id: 'transfer', label: 'Transferència', icon: Banknote, color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300', barColor: 'bg-emerald-500' },
  { id: 'other', label: 'Altres', icon: HelpCircle, color: 'bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300', barColor: 'bg-slate-500' },
];

export const CURRENCIES: Currency[] = [
  { code: 'EUR', symbol: '€', locale: 'ca-ES', name: 'Euro' },
  { code: 'USD', symbol: '$', locale: 'en-US', name: 'Dòlar EUA' },
  { code: 'GBP', symbol: '£', locale: 'en-GB', name: 'Lliura Esterlina' },
  { code: 'JPY', symbol: '¥', locale: 'ja-JP', name: 'Ien Japonès' },
  { code: 'MXN', symbol: '$', locale: 'es-MX', name: 'Peso Mexicà' },
];