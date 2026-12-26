// Paměť výpočtů jednoho kusu nábytku: při posunu jednoho kusu se ostatní nepočítají znovu. Model je neměnný,
// nový příkaz vymění jen změněné části – platí-li pro kus stejné části, platí i starý výsledek.
import type { Model } from '../model/types.ts';
import { solidKernelVersion } from '../mesh/index.ts';

/** Části modelu, na kterých tělesa jednoho kusu nezávisí (mění se při posunu a kreslení). */
const FREE: ReadonlySet<string> = new Set<keyof Model>([
  'cabinets',
  'items',
  'worktops',
  'furnitureAssemblies',
  'dimensions',
  'views',
  'views3d',
  'sections',
  'schedules',
  'drafts',
  'sheets',
  'groups',
  'symbols',
  'display',
]);

/** Navíc u předmětů a pracovních desek: na stěnách a střechách závisí jen skříň (šikmina). */
const BUILDING: ReadonlySet<string> = new Set<keyof Model>(['elements', 'openings', 'relations', 'rooms']);

/** Na čem tělesa kusu závisí: `roof` = i na střeše nad ním (skříň), `own` = jen na knihovnách projektu. */
export type Depends = 'roof' | 'own';

function sameParts(a: Model, b: Model, on: Depends): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Model>;
  for (const k of keys) if (a[k] !== b[k] && !FREE.has(k) && !(on === 'own' && BUILDING.has(k))) return false;
  return true;
}

/** Otisk částí modelu, které tělesa určují: stejný objekt = stejné části (i stejná knihovna odečítání). */
export type PartsStamp = object;

interface Stamped {
  readonly stamp: PartsStamp;
  readonly kernel: number;
}

function stamper(on: Depends): (m: Model) => PartsStamp {
  const stamps = new WeakMap<Model, Stamped>();
  let last: (Stamped & { readonly m: WeakRef<Model> }) | null = null;
  return (m) => {
    const kernel = solidKernelVersion();
    const old = stamps.get(m);
    if (old?.kernel === kernel) return old.stamp;
    const before = last?.kernel === kernel ? last.m.deref() : undefined;
    const stamp = last && before && sameParts(before, m, on) ? last.stamp : {};
    stamps.set(m, { stamp, kernel });
    last = { m: new WeakRef(m), stamp, kernel };
    return stamp;
  };
}

const STAMPERS: Readonly<Record<Depends, (m: Model) => PartsStamp>> = {
  roof: stamper('roof'),
  own: stamper('own'),
};
export const partsStamp = (m: Model, on: Depends): PartsStamp => STAMPERS[on](m);

/** Zapamatuje výsledek podle kusu a doplňkového klíče; platí, dokud se nezmění části modelu, na kterých závisí. */
export function remember<T extends object, R>(on: Depends, build: (m: Model, x: T, key: string) => R) {
  const known = new WeakMap<T, { stamp: PartsStamp; key: string; value: R }>();
  return (m: Model, x: T, key = ''): R => {
    const stamp = partsStamp(m, on);
    const old = known.get(x);
    if (old && old.key === key && old.stamp === stamp) return old.value;
    const value = build(m, x, key);
    known.set(x, { stamp, key, value });
    return value;
  };
}
