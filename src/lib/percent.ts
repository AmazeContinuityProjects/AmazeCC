/**
 * An attendance percentage as the "One decimal place" setting wants it: 82.5
 * or 82. Rounds down, so 74.9% never reads as 75%.
 */
export function formatPercent(value: number, oneDecimal = false): string {
  if (!Number.isFinite(value)) return "0";
  const step = oneDecimal ? 10 : 1;
  // The tiny amount undoes binary fractions such as 28.999999999999996.
  return (Math.floor(value * step + 1e-9) / step).toFixed(oneDecimal ? 1 : 0);
}
