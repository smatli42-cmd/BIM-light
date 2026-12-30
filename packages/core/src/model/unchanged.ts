// Změnil příkaz něco? (fronta 01-19: prázdný krok Zpět). Porovnává hodnoty; části se stejným objektem přeskočí,
// takže cena je úměrná tomu, co příkaz přepsal.

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Stejný obsah dvou hodnot modelu (JSON); chybějící klíč a `undefined` se nerozlišují. */
export function sameContent(a: unknown, b: unknown): boolean {
  // −0 (zrcadlení, otočení) je pro soubor i kresbu nula.
  if (a === b || Object.is(a, b)) return true;
  if (!isObject(a) || !isObject(b) || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const other = b as unknown as unknown[];
    return a.length === other.length && a.every((v, i) => sameContent(v, other[i]));
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((k) => sameContent(a[k], b[k]));
}
