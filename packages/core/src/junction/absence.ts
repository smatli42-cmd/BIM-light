// Které napojené stěny v dané výšce nejsou a co tam stojí místo nich (výškové pásy a půdorys v rovině řezu).
import type { PathEnd } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';

/** Stěna, která u konce stojí nad (pod) chybějící stěnou, i když s ním napojená není. */
export type Standing = Readonly<Partial<Record<PathEnd, Id>>>;

export interface Absence {
  /** Napojené stěny, které ve zkoumané výšce nejsou. */
  readonly ids: ReadonlySet<Id>;
  readonly standing: Standing;
  /** Stěny v rohu, ze kterých ve zkoumané výšce pokračuje jen izolace nebo obklad, zdivo už ne (bare.ts). */
  readonly bare: ReadonlySet<Id>;
  /** Klíč do mezipamětí; stejný obsah = stejný klíč, prázdný = nic nechybí. */
  readonly key: string;
}

export const NOTHING_ABSENT: Absence = { ids: new Set(), standing: {}, bare: new Set(), key: '' };

export function absence(ids: readonly Id[], standing: Standing = {}, bare: readonly Id[] = []): Absence {
  if (!ids.length && !bare.length) return NOTHING_ABSENT;
  const above = (['start', 'end'] as const).flatMap((e) => (standing[e] ? [`${e}:${standing[e]}`] : []));
  const only = bare.length ? [`zdivo:${[...bare].sort().join(',')}`] : [];
  const key = [[...ids].sort().join(','), ...above, ...only].join('^');
  return { ids: new Set(ids), standing, bare: new Set(bare), key };
}
