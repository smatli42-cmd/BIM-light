// Porovnání dat modelu podle hodnoty (čistý JSON, na pořadí klíčů nezáleží). Generátory krovu a vikýře jím
// poznají díl, který vyšel stejně, a nechají v modelu původní objekt (fronta 21-1, 23-1) – co se nezměnilo,
// se pak dál nepřepočítává ani se netváří jako změna obsahu skupiny.

export function sameData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  const keys = Object.keys(x);
  return (
    keys.length === Object.keys(y).length && keys.every((k) => Object.hasOwn(y, k) && sameData(x[k], y[k]))
  );
}

/** Původní objekt, když má nový stejný obsah; jinak nový. */
export const keepSame = <T>(old: T | undefined, next: T): T =>
  old !== undefined && sameData(old, next) ? old : next;
