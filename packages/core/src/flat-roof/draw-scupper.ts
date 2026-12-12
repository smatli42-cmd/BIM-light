// Pojistný přepad ve výkresu střechy (STAV-plocha-strecha P3, akceptační list 2; návrh 4: „přepady (chrlič,
// šipka přes atiku)“): obdélník chrliče od vnitřního líce atiky přes její tloušťku a vyložení a šipka ven.
// Odvozená kresba desky (nic se neukládá, základ 4); pero dává položka slab.drains (funkce grafiky, základ 11).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { stationAt } from '../opening/along.ts';
import { parapetEdges } from '../parapet/find.ts';
import type { Slab } from '../slab/types.ts';
import { wallThicknesses } from '../wall/taper.ts';
import { slabScuppers } from './check.ts';

const at = (p: Vec2, d: Vec2, k: number): Vec2 => ({ x: p.x + d.x * k, y: p.y + d.y * k });

/** Chrliče přepadů v atikách střechy; `size` = velikost hrotu šipky v mm modelu. */
export function drawScuppers(model: Model, s: Slab, stroke: Stroke, size: number): Primitive[] {
  const edges = parapetEdges(model, s);
  return slabScuppers(model, s).flatMap((o): Primitive[] => {
    const e = edges.find((x) => x.wall.id === o.hostId);
    if (!e || !o.scupper) return [];
    const len = Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y);
    const d = { x: (e.b.x - e.a.x) / len, y: (e.b.y - e.a.y) / len };
    const n = { x: d.y, y: -d.x };
    const mid = stationAt(e.wall.path, o.offset + o.width / 2).point;
    const c = at(e.a, d, (mid.x - e.a.x) * d.x + (mid.y - e.a.y) * d.y);
    const out = wallThicknesses(model, e.wall).start + o.scupper.projection;
    const [l, r] = [at(c, d, -o.width / 2), at(c, d, o.width / 2)];
    const source = { elementId: o.id, role: 'přepad' };
    const tip = at(c, n, out + 2 * size);
    const barb = (k: number) => at(at(tip, n, -size), d, (k * size) / 2);
    return [
      { kind: 'line', points: [l, r, at(r, n, out), at(l, n, out)], closed: true, stroke, source },
      { kind: 'line', points: [at(c, n, -size), tip], closed: false, stroke, source },
      { kind: 'line', points: [barb(1), tip, barb(-1)], closed: false, stroke, source },
    ];
  });
}
