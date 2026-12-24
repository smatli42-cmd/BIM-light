// Osamostatnění základu (návrh 3.4, vypnuté Jde se stěnou / Jde se sloupkem): vlastní čára středu a konce přesně
// tam, kde pas skončil pod stěnou, u patky bod a natočení, takže se kresba nezmění. Stejně zůstane ručně
// upravený základ po smazání stěny nebo sloupku.
import { arcData, dist, offsetPath, type Path, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { omitIds } from '../model/update.ts';
import type { FootingSolved } from './foundation.ts';
import { foundationRelations } from './resolve.ts';
import type { Footing, FootingManual } from './types.ts';

/** Střed nosné vrstvy i s odsazením, prodloužený na krajní body obrysu; oblouk zůstane mezi konci osy. */
function fullPath(s: FootingSolved): Path {
  const p = offsetPath(s.base, s.outward * s.values.offset);
  const low = s.bodies[s.bodies.length - 1];
  if (p.kind === 'arc' && Math.abs(p.bulge) > 1e-9 && arcData(p).radius) return p;
  const len = dist(p.start, p.end) || 1;
  const d = { x: (p.end.x - p.start.x) / len, y: (p.end.y - p.start.y) / len };
  const pts = low?.shape.flatMap((x) => x.outer) ?? [];
  if (!pts.length) return p;
  const u = pts.map((q) => (q.x - p.start.x) * d.x + (q.y - p.start.y) * d.y);
  const at = (t: number): Vec2 => ({ x: p.start.x + d.x * t, y: p.start.y + d.y * t });
  return { kind: 'line', start: at(Math.min(...u)), end: at(Math.max(...u)) };
}

/** Horní líc odvozený od hostitele se zapíše jako vlastní úroveň. */
const keptTop = (s: FootingSolved): Pick<FootingManual, 'top'> =>
  s.values.top.at === 'host' || s.range.noSlab ? { top: { at: 'level', offset: s.range.top - s.floor } } : {};

/** Patka po osamostatnění: bod a natočení nesou i ruční odsazení. */
function detachedPad(s: FootingSolved, pad: NonNullable<FootingSolved['pad']>): Footing {
  const { offset: _x, offsetY: _y, angle: _a, ...kept } = s.footing.manual ?? {};
  const { manual: _m, ...f } = s.footing;
  const manual = { ...kept, ...keptTop(s) };
  return {
    ...f,
    place: { on: 'point', at: pad.at, angle: pad.angle },
    ...(Object.keys(manual).length && { manual }),
  };
}

/**
 * Pas po osamostatnění: čára nese odsazení, osa a vnější strana zůstanou, takže se části nepohnou ani u osy
 * v líci a nesouměrného přesahu (`hostWidth` = šířka nosné vrstvy, ze které se dál počítají).
 */
export function detachedFooting(s: FootingSolved): Footing {
  if (s.pad) return detachedPad(s, s.pad);
  const { offset: _o, ...kept } = s.footing.manual ?? {};
  return {
    ...s.footing,
    place: {
      on: 'line',
      path: fullPath(s),
      width: s.hostWidth,
      ...(s.outward < 0 && { outward: s.outward }),
    },
    manual: {
      ...kept,
      axis: s.values.axis,
      ends: [0, 0],
      ...keptTop(s),
    },
  };
}

/** Model s osamostatněným základem a bez jeho vztahu ke stěně nebo sloupku. */
export function withDetached(m: Model, s: FootingSolved): Model {
  const f = detachedFooting(s);
  const gone: Id[] = foundationRelations(m)
    .filter((r) => r.footingId === f.id)
    .map((r) => r.id);
  return { ...m, footings: { ...m.footings, [f.id]: f }, relations: omitIds(m.relations, gone) };
}
