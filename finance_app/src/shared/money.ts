// USD 정수 cents. Number를 거치지 않고 파싱/포맷한다.
export function parseUsd(value: string): bigint {
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(value)) throw new Error('USD must have at most two decimal places');
  const negative = value.startsWith('-');
  const [whole, fraction = ''] = (negative ? value.slice(1) : value).split('.');
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  return negative ? -cents : cents;
}
export function formatUsd(cents: bigint): string {
  const absolute = cents < 0n ? -cents : cents;
  const whole = (absolute / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${cents < 0n ? '−' : ''}$${whole}.${(absolute % 100n).toString().padStart(2, '0')}`;
}
