import { describe, expect, it } from 'vitest';
import { invoicePreview } from './invoice-preview';

describe('invoice preview', () => {
  it('matches the API for midpoint rounding and grouped VAT', () => {
    const line = { productId: 'test-product', quantity: 1, unitPrice: 0.03, discountRate: 0, vatRate: 20 };
    expect(invoicePreview([line, line, { ...line, unitPrice: 0.055, discountRate: 50 }]))
      .toEqual({ net: 0.09, discount: 0.03, vat: 0.02, total: 0.11 });
  });
});
