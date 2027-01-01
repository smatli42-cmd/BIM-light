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
  /**
   * Z chybějících ty, jejichž vrstvy vně nosné pokračují i tady (zeď pod pozednicí, wall-roof/plate-zone.ts): vnější
   * vrstvy se v rohu potkají jako pod korunou, nosná vrstva dojde jen k vnějšímu líci jejich nosné.
   */
  readonly clad: ReadonlySet<Id>;
  /** Klíč do mezipamětí; stejný obsah = stejný klíč, prázdný = nic nechybí. */
  readonly key: string;
}

export const NOTHING_ABSENT: Absence = {
  ids: new Set(),
  standing: {},
  bare: new Set(),
  clad: new Set(),
  key: '',
};

export function absence(
  ids: readonly Id[],
  standing: Standing = {},
  bare: readonly Id[] = [],
  clad: readonly Id[] = [],
): Absence {
  if (!ids.length && !bare.length) return NOTHING_ABSENT;
  const above = (['start', 'end'] as const).flatMap((e) => (standing[e] ? [`${e}:${standing[e]}`] : []));
  const marked = (name: string, of: readonly Id[]) =>
    of.length ? [`${name}:${[...of].sort().join(',')}`] : [];
  const key = [[...ids].sort().join(','), ...above, ...marked('zdivo', bare), ...marked('clad', clad)].join(
    '^',
  );
  return { ids: new Set(ids), standing, bare: new Set(bare), clad: new Set(clad), key };
}
