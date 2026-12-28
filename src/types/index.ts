// src/types/index.ts
import { LucideIcon } from 'lucide-react';

// --- UTILITATS DE TIPUS (Branding) ---
declare const __brand: unique symbol;
export type Brand<K, T> = K & { readonly [__brand]: T };

// --- NOUS TIPUS SEMÀNTICS ---
export type MoneyCents = Brand<number, 'MoneyCents'>; 
export type UserId = string;
export type ISODateString = string;

// --- HELPERS ---
export const toCents = (n: number): MoneyCents => Math.round(n) as MoneyCents;
export const asCents = (n: number): MoneyCents => n as MoneyCents;
export const unbrand = (m: MoneyCents): number => m;

// --- MONEDA ---
export type CurrencyCode = 'EUR' | 'USD' | 'GBP' | 'JPY' | 'MXN';

export interface Currency {
  code: CurrencyCode;
  symbol: string;
  locale: string;
  name: string; 
}

// --- CATEGORIES ---
export type CategoryId = 'food' | 'transport' | 'home' | 'drinks' | 'travel' | 'tickets' | 'shopping' | 'entertainment' | 'transfer' | 'other' | 'all';

export interface Category {
  id: CategoryId;
  label: string;
  icon: LucideIcon;
  color: string;
  barColor: string;
}

// --- USUARIS ---
export interface TripUser {
  id: UserId;             
  name: string;           
  email?: string;         
  isAuth?: boolean;       
  linkedUid?: string | null;     
  photoUrl?: string | null;
  isDeleted?: boolean;    
  headcount?: number; // Persones que representa (parella = 2, família de 5 = 5). Absent = 1
}

// --- DESPESES ---
export type SplitType = 'equal' | 'exact' | 'shares';

export interface Expense {
  id: string | number;    
  title: string;
  amount: MoneyCents;     
  payer: UserId;          
  category: CategoryId;
  involved: UserId[];     
  date: ISODateString;           
  splitType?: SplitType;  
  splitDetails?: Record<UserId, MoneyCents>; 
  roster?: UserId[]; // Qui hi havia al grup quan es va decidir el repartiment (per detectar qui s'uneix després)
  receiptUrl?: string | null;
  originalAmount?: number; 
  originalCurrency?: CurrencyCode; 
  exchangeRate?: number;       
}

// --- LOGS ---
export interface LogEntry {
  id: string;
  action: 'create' | 'update' | 'delete' | 'join' | 'settle' | 'settings' | 'leave';
  message: string;
  userId: UserId;
  userName: string;
  timestamp: ISODateString;
}

// --- RESULTATS DE CÀLCULS I PAGAMENTS ---
export interface Balance {
  userId: UserId;
  amount: MoneyCents;
}

export interface Settlement {
  from: UserId; 
  to: UserId;   
  amount: MoneyCents;
}

// [MILLORA RISC ZERO]: Centralitzem els mètodes de pagament en un tipus independent
export type PaymentMethodId = 'manual' | 'bizum' | 'transfer' | 'card';

export interface Payment {
  id: string;
  from: UserId;
  to: UserId;
  amount: MoneyCents;
  date: ISODateString;
  method: PaymentMethodId;
}

export interface CategoryStat extends Category {
  amount: MoneyCents;
  percentage: number;
}

// --- ESTRUCTURA PRINCIPAL (DOCUMENT) ---
export interface TripData {
  id: string;
  name: string;
  users: TripUser[];
  expenses: Expense[];
  payments?: Payment[]; 
  currency: Currency;
  createdAt: ISODateString;
  memberUids?: string[];   
  ownerId?: string; 
  logs?: LogEntry[];
  isDeleted?: boolean; 
  isSettled?: boolean; 
}