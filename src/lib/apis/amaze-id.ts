/** Operations where the student is known by their Amaze ID, on every AmazeCC host. */
export function isAmazeIdOperation(op: string): boolean {
  return /^(cabshare|profile|social)\//.test(op);
}
