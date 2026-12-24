// Kačírkový pás v půdorysu (plocha-strecha P4, akceptační list 7): šrafa materiálu pásu (tvar, pero a barvy
// z materiálu, základ 34) a vnitřní hranice pásu čarou položky slab.edgeStrip (funkce grafiky, základ 11).
import { keyhole } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { Slab } from '../slab/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { materialHatch } from '../wall/draw-hatch.ts';
import { edgeStripZones } from './edge-strip.ts';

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
