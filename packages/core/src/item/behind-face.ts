// Stěna za kusem nábytku jako plocha pro panel (opěrák nad lavicí): plocha patří kusu, takže panel jde s ním při posunu,
// otočení, kopii, smazání i do knihovny. Leží na líci nejbližší stěny za zády kusu; když tam žádná není, v rovině zad.
// Osy: u po čele kusu od jeho levého kraje, v = výška nad podlahou podlaží.
import { cabinetBox, cabinetFrame, toPlan } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { dot, pathLength, sub } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { allWalls } from '../wall/queries.ts';
import { sideRect, type SideFrame } from './side-face.ts';
import { nearFace, wallFrame } from './wall-face.ts';

/** Jak daleko za zády kusu ještě stojí „jeho“ stěna a o kolik smí kus do stěny zasahovat (mm). */
const REACH = 600;
const INSIDE = 60;
/** Výška plochy, když za kusem žádná stěna není (mm). */
const FREE_HEIGHT = 2600;

/** Vzdálenost líce stěny od zad kusu a výška stěny; null = za kusem rovnoběžná stěna není. */
export function wallBehind(m: Model, c: Cabinet): { gap: number; height: number } | null {
  const [f, k] = [cabinetFrame(m, c), cabinetBox(c)];
  const back = toPlan(f, k.x + k.dx / 2, k.y + k.dy);
  const floor = m.storeys[c.storeyId]?.elevation ?? 0;
  let best: { gap: number; height: number } | null = null;
  for (const w of allWalls(m)) {
    if (w.storeyId !== c.storeyId || w.outline) continue;
    const face = nearFace(m, w, toPlan(f, k.x + k.dx / 2, k.y + k.dy / 2)).face;
    const at = wallFrame(m, { wall: w.id, face });
    const u = at?.along(back) ?? -1;
    if (!at || u < 0 || u > pathLength(w.path)) continue;
    const near = wallFrame(m, { wall: w.id, face }, u);
    if (!near || dot(near.ey, f.ey) > -0.999) continue;
    const gap = dot(sub(toPlan(near, u, 0), back), f.ey);
    if (gap < -INSIDE || gap > REACH || (best && gap >= best.gap)) continue;
    best = { gap, height: wallHeight(m, w).top - floor };
  }
  return best;
}

/** Soustava stěny za kusem; null = kus zanikl. */
export function behindFrame(m: Model, cabinetId: Id): SideFrame | null {
  const c = m.cabinets?.[cabinetId];
  if (!c) return null;
  const [f, k] = [cabinetFrame(m, c), cabinetBox(c)];
  const wall = wallBehind(m, c);
  const height = wall?.height ?? FREE_HEIGHT;
  return {
    origin: toPlan(f, k.x, k.y + k.dy + (wall?.gap ?? 0)),
    ex: f.ex,
    ey: { x: -f.ey.x, y: -f.ey.y },
    z0: m.storeys[c.storeyId]?.elevation ?? 0,
    storeyId: c.storeyId,
    angle: c.angle,
    rings: [sideRect(k.dx, height)],
    facing: ((c.angle % 360) + 360) % 360,
    ...{ length: k.dx, height, low: 0 },
  };
}
