// Úchyty jediného vybraného základu v půdorysu základů (maketa N3, N4): pas má čtverečky na obou bocích a na
// koncích osy, patka v rozích. Geometrii dává jádro (footingDimEdge, padRect).
import {
  footingDimEdge,
  padExtent,
  padRect,
  solvedFooting,
  type Id,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../session/session.ts';
import type { SlabGripView } from './hits.ts';

/** Úchyty pasu: levý a pravý bok, začátek a konec osy. */
export const STRIP_GRIPS = ['left', 'right', 'start', 'end'] as const;

const middle = (a: Vec2, b: Vec2): Vec2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Body úchytů v mm; obloukový pas má jen konce. */
export function footingGripPoints(m: Model, id: Id): (Vec2 | null)[] {
  const f = solvedFooting(m, id);
  if (!f) return [];
  if (f.pad) {
    const { width, length } = padExtent(f.pad);
    return padRect(f.pad.at, f.pad.angle, width, length);
  }
  const sides = [0, 1].map((i) => {
    const e = footingDimEdge(m, id, i);
    return e && middle(e.start, e.end);
  });
  // Samostatný pas se táhne za konec své čáry (drží rohy s dalšími pasy), pas pod stěnou za konec s přesahem.
  const line = f.footing.place.on === 'line' ? f.base : f.axis;
  return [...sides, line.start, line.end];
}

export function footingGripViews(s: Session, id: Id): SlabGripView[] {
  if (s.view.kind !== 'foundation') return [];
  return footingGripPoints(s.model, id).flatMap((p, index) =>
    p ? [{ kind: 'footing' as const, id, index, end: 'vertex' as const, at: s.viewport.toScreen(p) }] : [],
  );
}
