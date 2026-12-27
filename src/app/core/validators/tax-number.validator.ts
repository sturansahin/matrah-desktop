import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export function isValidVkn(raw: string): boolean {
  const vkn = raw.trim();
  if (!/^\d{10}$/.test(vkn)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    const digit = Number(vkn[i]);
    const a = (digit + 9 - i) % 10;
    let b = (a * (1 << (9 - i))) % 9;
    if (a !== 0 && b === 0) {
      b = 9;
    }
    sum += b;
  }

  const control = (10 - (sum % 10)) % 10;
  return control === Number(vkn[9]);
}

export function isValidTckn(raw: string): boolean {
  const tckn = raw.trim();
  if (!/^\d{11}$/.test(tckn)) return false;
  if (tckn[0] === '0') return false;
  if (/^(\d)\1{10}$/.test(tckn)) return false;

  const d = Array.from(tckn, Number);
  const odd = d[0] + d[2] + d[4] + d[6] + d[8];
  const even = d[1] + d[3] + d[5] + d[7];
  let d10 = (odd * 7 - even) % 10;
  if (d10 < 0) d10 += 10;
  if (d[9] !== d10) return false;

  const sum10 = d.slice(0, 10).reduce((acc, n) => acc + n, 0);
  return d[10] === sum10 % 10;
}

export function isValidTaxNumber(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const cleaned = raw.trim();
  if (cleaned.length === 10) return isValidVkn(cleaned);
  if (cleaned.length === 11) return isValidTckn(cleaned);
  return false;
}

export function taxNumberValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = String(control.value ?? '').trim();
    if (!value) return null;
    return isValidTaxNumber(value) ? null : { invalidTaxNumber: true };
  };
}
