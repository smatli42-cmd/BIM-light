// Přečíslování balíčku a porovnání obsahu. Odkazy mezi záznamy jsou id v libovolném poli (i v klíči, např.
// `wallId:ref` u povrchů místnosti) – nepíše se ruční seznam polí. Id prvků jsou IFC GlobalId (22 náhodných
// znaků), takže se nahrazují i uvnitř textu; id knihovních definic bývají čitelná („mat-roof-tiles“) a mění
// se jen jako celá hodnota.
import { isGlobalId, type Id } from '../ids/index.ts';

export interface IdMap {
  /** Id, které se nahradí jen jako celá hodnota nebo klíč. */
  readonly exact: ReadonlyMap<Id, Id>;
  /** GlobalId, která se nahradí i uvnitř textu (klíč povrchu `wallId:strana`). */
  readonly inner: ReadonlyMap<Id, Id>;
}

const escape = (s: string) => s.replace(/[$^.*+?()[\]{}|\\]/g, '\\$&');

/** Rozdělí mapu na nahrazení celých hodnot a nahrazení GlobalId uvnitř textu. */
export function idMap(map: ReadonlyMap<Id, Id>): IdMap {
  const exact = new Map<Id, Id>();
  const inner = new Map<Id, Id>();
  for (const [a, b] of map) if (a !== b) (isGlobalId(a) ? inner : exact).set(a, b);
  return { exact, inner };
}

/** Kopie hodnoty s nahrazenými id (hodnoty i klíče objektů). */
export function remapIds<T>(value: T, m: IdMap): T {
  if (!m.exact.size && !m.inner.size) return value;
  const re = m.inner.size ? new RegExp([...m.inner.keys()].map(escape).join('|'), 'g') : null;
  const str = (s: string): string => {
    const whole = m.exact.get(s) ?? m.inner.get(s);
    if (whole !== undefined) return whole;
    return re && s.length >= 22 ? s.replace(re, (x) => m.inner.get(x) ?? x) : s;
  };
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return str(v);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object')
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [str(k), walk(x)]));
    return v;
  };
  return walk(value) as T;
}

/** Všechny texty v hodnotě (hodnoty i klíče) – hledání odkazů na šrafy a definice. */
export function stringsIn(value: unknown, out = new Set<string>()): Set<string> {
  if (typeof value === 'string') out.add(value);
  else if (Array.isArray(value)) value.forEach((x) => stringsIn(x, out));
  else if (value && typeof value === 'object')
    for (const [k, x] of Object.entries(value)) {
      out.add(k);
      stringsIn(x, out);
    }
  return out;
}

/** Stejný obsah bez ohledu na pořadí klíčů; chybějící pole = undefined. */
export function sameContent(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((x, i) => sameContent(x, b[i]));
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(ra), ...Object.keys(rb)]);
  return [...keys].every((k) => sameContent(ra[k], rb[k]));
}
