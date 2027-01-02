// Společné pro posun a překlopení anotací řezu (rebase.ts, mirror.ts).
import type { Id } from '../ids/index.ts';
import type { LevelRef } from '../level-dim/types.ts';

/** Poloha značky je posun od otvoru nebo rohu stěny, ne od okraje výkresu. */
export const relativeLevel = (r: LevelRef) => r.kind === 'opening' || r.kind === 'terrainMark';

/** Tabulka se změněnými položkami `own`; bez nich tatáž. */
export const mapOwn = <T>(
  rec: Readonly<Record<Id, T>>,
  own: (x: T) => boolean,
  f: (x: T) => T,
): Readonly<Record<Id, T>> =>
  Object.values(rec).some(own)
    ? Object.fromEntries(Object.entries(rec).map(([id, x]) => [id, own(x) ? f(x) : x]))
    : rec;
