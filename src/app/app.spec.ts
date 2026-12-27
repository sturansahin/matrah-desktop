import { describe, expect, it } from 'vitest';
import {
  isValidTaxNumber,
  isValidTckn,
  isValidVkn
} from './core/validators/tax-number.validator';

describe('Turkish VKN & TCKN Validators', () => {
  it('validates 10-digit VKN including edge cases', () => {
    expect(isValidVkn('1234567890')).toBe(true);
    expect(isValidVkn('1234567899')).toBe(false);
    expect(isValidVkn('12345')).toBe(false);
  });

  it('validates 11-digit TCKN checksums and rejects invalid patterns', () => {
    expect(isValidTckn('10000000146')).toBe(true);
    expect(isValidTckn('10000000145')).toBe(false);
    expect(isValidTckn('00000000000')).toBe(false);
    expect(isValidTckn('11111111111')).toBe(false);
  });

  it('detects both VKN and TCKN via unified isValidTaxNumber', () => {
    expect(isValidTaxNumber('1234567890')).toBe(true);
    expect(isValidTaxNumber(' 10000000146 ')).toBe(true);
    expect(isValidTaxNumber('invalid')).toBe(false);
  });
});
