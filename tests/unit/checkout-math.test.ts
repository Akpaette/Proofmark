import { describe, expect, it } from 'vitest';
import { calculateCheckoutTotals } from '../../src/lib/validation';

describe('calculateCheckoutTotals', () => {
  it('computes subtotal, discount, tax, and total accurately', () => {
    const res = calculateCheckoutTotals(
      [
        { quantity: 2, unitPrice: 100, discountAmount: 10 },
        { quantity: 1, unitPrice: 50, discountAmount: 0 },
      ],
      15,
      7.5
    );
    expect(res.subtotal).toBe(250);
    expect(res.totalDiscount).toBe(25);
    expect(res.taxAmount).toBe(16.88);
    expect(res.total).toBe(241.88);
  });
});
