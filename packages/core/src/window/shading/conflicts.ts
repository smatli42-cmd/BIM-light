// Do čeho kastlík stínění naráží (návrh venkovních žaluzií, Na co program upozorní): jiný otvor téže stěny, deska před
// nosnou stěnou (balkon, markýza), vršek stěny nebo střecha. Jen upozornění, nic se neposouvá.
import { pointInPolygon } from '../../geometry/inside.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Model } from '../../model/types.ts';
import { openingLevels, openingSpan, openingsOf } from '../../opening/geometry.ts';
import type { Opening } from '../../opening/types.ts';
import { slabLevels } from '../../slab/geometry.ts';
import { allSlabs } from '../../slab/queries.ts';
import { getWall } from '../../wall/queries.ts';
import { wallTopAt } from '../../wall-roof/plate-ends.ts';
import { fillPlace, planPoint, type FillPlace } from '../place.ts';
import type { ShadingBox } from './box.ts';

const TOL = 0.5;
type Span = readonly [number, number];
const meets = (a: Span, b: Span) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > TOL;

/** Stojí prvek `x` v modelu zároveň s oknem: hlavní model, nebo tatáž varianta. */
const together = ({ variant: v }: Pick<Opening, 'variant'>, { variant: w }: Opening): boolean =>
  v.kind === 'main' || (w.kind === 'variant' && v.setId === w.setId && v.variantId === w.variantId);

/** Body kastlíku v půdorysu: po délce okraje a střed, v hloubce kousek od líce, střed a kousek od zadní hrany. */
function samples(p: FillPlace, b: ShadingBox): Vec2[] {
  const at = ([a, c]: Span) => [a + 1, (a + c) / 2, c - 1];
  return at(b.length).flatMap((x) => at(b.depth).map((v) => planPoint(p, x, v)));
}

export function shadingConflicts(model: Model, o: Opening, b: ShadingBox): string[] {
  const p = fillPlace(model, o);
  if (!p || !b.cuts) return [];
  const wall = getWall(model, o.hostId);
  const z: Span = [p.bottom + b.bottom, p.bottom + b.top];
  const { s0, s1 } = openingSpan(o);
  const out: string[] = [];
  // Délka kastlíku po stěně; x a délka stěny můžou jít proti sobě.
  const s: Span = p.xAlongS ? [s0 + b.length[0], s0 + b.length[1]] : [s1 - b.length[1], s1 - b.length[0]];
  const hit = openingsOf(model, wall.id).some((q) => {
    if (q.id === o.id || q.status === 'demolished' || !together(q, o)) return false;
    const [span, level] = [openingSpan(q), openingLevels(model, q, wall)];
    return meets(s, [span.s0, span.s1]) && meets(z, [level.bottom, level.top]);
  });
  if (hit) out.push('Kastlík naráží na jiný otvor ve stěně');
  const points = samples(p, b);
  const slab = allSlabs(model).find((d) => {
    const { bottom, top } = slabLevels(model, d);
    if (d.status === 'demolished' || !together(d, o) || !meets(z, [bottom, top])) return false;
    return points.some((q) => pointInPolygon(q, d.outline));
  });
  if (slab) out.push('Kastlík naráží na desku (balkon nebo strop)');
  const over = Math.max(...points.map((q) => z[1] - wallTopAt(model, wall, q)));
  if (over > TOL)
    out.push(
      wall.roofAttach
        ? `Kastlík sahá o ${Math.ceil(over)} mm do střechy`
        : `Kastlík přesahuje horní hranu stěny o ${Math.ceil(over)} mm`,
    );
  return out;
}
