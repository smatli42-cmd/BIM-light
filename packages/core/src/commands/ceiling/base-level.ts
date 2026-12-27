// Základní úroveň podhledu s vlastním obrysem se mění jako každá jiná úroveň: rozměry, odstupy od stěn místnosti, posun
// na osu a nad stůl. Obrys se tu na chvíli čte jako tvar úrovně v místnosti a zapíše se zpátky.
import { carryEdges, ringBox } from '../../ceiling/edge-carry.ts';
import { boxPoints } from '../../ceiling/level-box.ts';
import { roomPolys, type CeilingSolved } from '../../ceiling/solve.ts';
import {
  BASE_LEVEL,
  BASE_LEVEL_NAME,
  type Ceiling,
  type CeilingLevel,
  type CeilingLevelShape,
} from '../../ceiling/types.ts';
import type { Model } from '../../model/types.ts';
import { fail } from '../types.ts';

/** Kam až jde obrys mimo místnost natáhnout (mm). */
const FAR = 100_000;

export interface OwnBase {
  /** Podhled, jehož plocha je místnost: k jejím stěnám se měří a na její osu se středí. */
  readonly solved: CeilingSolved;
  readonly level: CeilingLevel;
}

export function ownBase(m: Model, s: CeilingSolved): OwnBase {
  const o = s.ceiling.outline;
  if (o.kind !== 'own')
    return fail('invalid', 'Základní úroveň drží obrys místnosti, má jen výšku a skladbu');
  const { holes: _holes, ...shape } = o;
  const b = ringBox(o);
  const around = boxPoints({ x0: b.x0 - FAR, y0: b.y0 - FAR, x1: b.x1 + FAR, y1: b.y1 + FAR });
  const plan = s.room ? roomPolys(m, s.room) : [];
  return {
    solved: { ...s, plan: plan.length ? plan : [{ outer: around, holes: [] }] },
    level: { id: BASE_LEVEL, name: BASE_LEVEL_NAME, kind: 'island', height: s.ceiling.height, shape },
  };
}

/** Odstup ani osa místnosti bez místnosti neexistují. */
export const needRoom = (s: CeilingSolved): void =>
  s.room ? undefined : void fail('invalid', 'Podhled není v žádné místnosti, odstup od stěny nemá');

/** Podhled s obrysem ze změněného tvaru; otvory zůstanou na svém místě. */
export function withBaseShape(c: Ceiling, shape: CeilingLevelShape): Ceiling {
  if (shape.kind !== 'own' || c.outline.kind !== 'own') return c;
  const { holes } = c.outline;
  return carryEdges(c, { ...c, outline: { ...shape, ...(holes && { holes }) } });
}
