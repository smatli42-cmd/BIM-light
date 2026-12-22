// Kresba otvoru, který stěnu v rovině řezu nepřeruší (plán stěn Z4, rozhodnutí 2: české zvyklosti):
// otvor celý nad rovinou řezu nebo pod ní = čárkovaný obrys v tloušťce stěny. Pero, barva a typ čáry
// z funkce grafiky (základ 11): položky opening.above a opening.below; otvor v řezu nekreslí nic navíc –
// stěnu přeruší výřez vrstev.
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { getWall } from '../wall/queries.ts';
import { pointAtStation } from './along.ts';
import { openingAcross } from './edges.ts';
import { openingSpan } from './geometry.ts';
import { cutRelation } from './plan-cut.ts';
import type { Opening } from './types.ts';
import { openingSubject } from './layer.ts';

/** Fakta o otvoru pro funkci grafiky. */
export function openingFacts(model: Model, o: Opening): ElementFacts {
  const facts = {
    id: o.id,
    category: o.category,
    discipline: o.discipline,
    status: o.status,
    variant: variantKey(o.variant),
    typeId: '',
    materialIds: [],
    layer: openingSubject(model, o),
  };
  return o.graphicOverride ? { ...facts, graphicOverride: o.graphicOverride } : facts;
}

/** Počet úseků obrysu otvoru po oblouku. */
const ARC_STEPS = 16;

/** Obrys otvoru v půdorysu (čtyřúhelník v tloušťce stěny, u niky do hloubky). */
export function openingOutline(model: Model, o: Opening) {
  const host = getWall(model, o.hostId);
  const { s0, s1 } = openingSpan(o);
  const [a, b] = openingAcross(model, o);
  const at = (s: number, v: number) => pointAtStation(host.path, s, v);
  // U obloukové stěny obrys sleduje líce (body po oblouku), ostění jsou radiální (hlášení 2026-11-26).
  const n = host.path.kind === 'arc' && Math.abs(host.path.bulge) > 1e-9 ? ARC_STEPS : 1;
  const st = Array.from({ length: n + 1 }, (_, i) => s0 + ((s1 - s0) * i) / n);
  return [...st.map((s) => at(s, a)), ...st.reverse().map((s) => at(s, b))];
}

/** Obrys otvoru mimo rovinu řezu (nad řezem čerchovaně, pod ním čárkovaně); otvor v řezu = nic. */
export function drawOpening(model: Model, o: Opening, cutPlane: number, g: ElementGraphics): Primitive[] {
  const host = getWall(model, o.hostId);
  const relation = cutRelation(model, o, host, cutPlane);
  if (relation === 'cut') return [];
  // U1 (2026-12-06): nad rovinou řezu dvojčerchovaně, pod ní (skrytá hrana) čárkovaně.
  const item = g.item(relation === 'above' ? 'opening.above' : 'opening.below');
  if (!item) return [];
  return [
    {
      kind: 'line',
      points: openingOutline(model, o),
      closed: true,
      stroke: item.stroke,
      source: { elementId: o.id, role: 'otvor mimo řez' },
    },
  ];
}
