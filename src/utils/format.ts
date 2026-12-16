export function formatPkrFromMinor(amountMinor: number): string {
  const negative = amountMinor < 0;
  const absMinor = Math.abs(amountMinor);
  const pkr = Math.round(absMinor / 100);
  const formatted = pkr.toLocaleString('en-PK');
  return `${negative ? '-' : ''}PKR ${formatted}`;
}

export function isValidCnicFormat(input: string): boolean {
  const digits = input.replace(/\D/g, '');
  return digits.length === 13;
}

export function normalizePlate(plate: string): string {
  return plate.toUpperCase().replace(/[^A-Z0-9]/g, '');
}
