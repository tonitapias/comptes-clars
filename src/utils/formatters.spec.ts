import { describe, it, expect } from 'vitest';
import { getPaymentMethodLabel } from './formatters';
import { LITERALS } from '../constants/literals';

describe('getPaymentMethodLabel', () => {
  it('diu el mateix que el botó que es tria en saldar', () => {
    expect(getPaymentMethodLabel('manual')).toBe(LITERALS.MODALS.PAYMENT_METHODS.MANUAL);
    expect(getPaymentMethodLabel('bizum')).toBe(LITERALS.MODALS.PAYMENT_METHODS.BIZUM);
    expect(getPaymentMethodLabel('card')).toBe(LITERALS.MODALS.PAYMENT_METHODS.CARD);
  });

  it('un pagament pel banc surt com a transferència', () => {
    expect(getPaymentMethodLabel('transfer')).toBe('Transferència');
  });
});
