// Kačírkový pás v půdorysu (plocha-strecha P4, akceptační list 7): šrafa materiálu pásu (tvar, pero a barvy
// z materiálu, základ 34) a vnitřní hranice pásu čarou položky slab.edgeStrip (funkce grafiky, základ 11).
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Slab } from '../slab/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { materialHatch } from '../wall/draw-hatch.ts';
import { edgeStripZones } from './edge-strip.ts';

const near = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** Obrys s dírami jako jeden mnohoúhelník „klíčové dírky“ (most z prvního bodu k nejbližšímu bodu díry). */
function keyhole(p: PlanePolygon): Vec2[] {
  let poly = [...p.outer];
  for (const h of p.holes) {
    const start = poly[0];
    if (!start || h.length < 3) continue;
    const k = h.reduce((best, q, i) => (near(q, start) < near(h[best] as Vec2, start) ? i : best), 0);
    const ring = [...h.slice(k), ...h.slice(0, k)];
    poly = [start, ...ring, ring[0] as Vec2, ...poly];
  }
  return poly;
}

export function drawEdgeStrip(model: Model, s: Slab, g: ElementGraphics): Primitive[] {
  const item = g.item('slab.edgeStrip');
  const zones = item && s.edgeStrip ? edgeStripZones(s) : null;
  if (!item || !zones || !s.edgeStrip) return [];
  const look = {
    material: (id: string) => model.materials[id],
    hatch: (id: string) => model.display.hatches[id],
  };
  const id = s.edgeStrip.materialId;
  const hatch = zones.strip.flatMap((p) => materialHatch(id, keyhole(p), g.effect, look, s.id));
  const source = { elementId: s.id, role: 'kačírkový pás' };
  const lines = zones.inner.map((p): Primitive => ({
    kind: 'line',
    points: p.outer,
    closed: true,
    stroke: item.stroke,
    source,
  }));
  return [...hatch, ...lines];
}
