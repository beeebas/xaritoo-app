/** Money helpers. Amounts are integer minor units (paisa). Basis points: 10000 = 100%. */
export const bp = (amount: number, basisPoints: number) => Math.round((amount * basisPoints) / 10000);

/** NPR 120 -> 12000 paisa. */
export const toMinor = (major: number) => Math.round(major * 100);
export const toMajor = (minor: number) => minor / 100;

export function randomDigits(n: number): string {
  let s = '';
  for (let i = 0; i < n; i++) s += Math.floor(Math.random() * 10).toString();
  return s;
}

export function orderCode(): string {
  const t = Date.now().toString(36).toUpperCase().slice(-5);
  return `SA${t}${randomDigits(4)}`;
}
