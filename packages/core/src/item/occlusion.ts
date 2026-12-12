// Zakrytí předmětu v pohledu / řezu (kontrola rozdílu P1): předmět, na který od roviny pohledu nevidí ani jeden
// roh (pohledová přímka protne stěnu podlaží), se nekreslí – postel za fasádou se v pohledu neukáže. Částečně
// zakrytý se kreslí celý (Rozhodl Code 7); přesné zakrývání až s cestou těles jako u skříní.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { SectionFrame } from '../section/frame.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { at } from '../cabinet/section.ts';
import { allWalls } from '../wall/queries.ts';

const cross = (o: Vec2, a: Vec2, b: Vec2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Protínají se úsečky ab a cd (vlastní průsečík)? */
function segmentsCross(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

function crossesPolygon(a: Vec2, b: Vec2, poly: readonly Vec2[]): boolean {
  return poly.some((p, i) => {
    const q = poly[(i + 1) % poly.length];
    return q !== undefined && segmentsCross(a, b, p, q);
  });
}

/** Zakrývají stěny podlaží všechny rohy předmětu (pohledová přímka od roviny k rohu protne stěnu)? */
export function itemHidden(m: Model, storeyId: string, f: SectionFrame, corners: readonly Vec2[]): boolean {
  const walls = allWalls(m).filter((w) => w.storeyId === storeyId && w.variant.kind === 'main');
  if (walls.length === 0) return false;
  const polys = walls.map((w) => wallFootprint(m, w)).filter((p) => p.length >= 3);
  return corners.every((c) => {
    const d = Math.max(0, at(f, c).d);
    const eye = { x: c.x - f.look.x * d, y: c.y - f.look.y * d };
    return polys.some((poly) => crossesPolygon(eye, c, poly));
  });
}
