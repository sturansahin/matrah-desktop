import { LineInput } from '../../core/accounting/accounting.service';

function scaled(value: number, scale: number): bigint {
  const positive = Number.isFinite(value) ? Math.max(0, Math.min(value, 1_000_000)) : 0;
  return BigInt(Math.round(positive * scale));
}

function roundPositive(value: bigint, divisor: bigint): bigint {
  return (value + divisor / 2n) / divisor;
}

export function invoicePreview(lines: LineInput[]) {
  let net = 0n;
  let discount = 0n;
  const vatByRate = new Map<bigint, bigint>();
  for (const line of lines) {
    const gross = roundPositive(scaled(line.quantity, 10_000) * scaled(line.unitPrice, 10_000), 1_000_000n);
    const allowance = roundPositive(gross * scaled(Math.min(line.discountRate, 100), 100), 10_000n);
    const lineNet = gross - allowance;
    const rate = scaled(line.vatRate, 100);
    net += lineNet;
    discount += allowance;
    vatByRate.set(rate, (vatByRate.get(rate) ?? 0n) + lineNet * rate);
  }
  let vat = 0n;
  for (const amount of vatByRate.values()) {
    vat += roundPositive(amount, 10_000n);
  }
  return {
    net: Number(net) / 100, discount: Number(discount) / 100,
    vat: Number(vat) / 100, total: Number(net + vat) / 100,
  };
}
