// Porovnání dat přírůstkové 3D scény (nález 55-1): model je neměnný, takže stejný objekt = stejná data bez čtení.
// Když se objekt liší (výpočet proběhl znovu), rozhodne obsah – nezměněný výsledek zůstane původním objektem
// a dál po řetězu (ořez, hrany, grafická karta) se s ním nic nedělá.

type Data = Readonly<Record<string, unknown>>;

/** Jsou data stejná? Funkce a výčty (Map, Set) jen totožností; čísla přesně. */
export function sameData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a)) return Array.isArray(b) && sameList(a, b);
  if (Object.getPrototypeOf(a) !== Object.prototype || Object.getPrototypeOf(b) !== Object.prototype)
    return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((k) => k in b && sameData((a as Data)[k], (b as Data)[k]))
  );
}

/** Seznamy se stejným obsahem ve stejném pořadí. */
export function sameList(a: readonly unknown[], b: readonly unknown[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && !sameData(a[i], b[i])) return false;
  return true;
}

/** Nový výsledek, nebo původní objekt, když se obsahem neliší. */
export const keepSame = <T>(old: T | undefined, next: T): T =>
  old !== undefined && sameData(old, next) ? old : next;

/** Seznam z původních položek tam, kde se obsahem neliší (podle pořadí); beze změny původní seznam. */
export function keepItems<T>(old: readonly T[] | undefined, next: readonly T[]): readonly T[] {
  if (!old) return next;
  const out = next.map((x, i) => keepSame(old[i], x));
  return out.length === old.length && out.every((x, i) => x === old[i]) ? old : out;
}
