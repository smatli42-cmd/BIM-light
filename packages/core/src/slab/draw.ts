// Kresba desky v půdorysu (D1). Deska pod rovinou řezu = obrys v pohledu (plná čára, pero pohledu),
// nad rovinou řezu = dvojčerchovaně (jako otvor nad řezem, české zvyklosti), protnutá rovinou řezu = obrys
// perem řezu. Volitelná plná výplň z grafiky (`fillColor`). Pero, barva a typ čáry vždy z funkce
// grafiky (základ 11): položky slab.below, slab.cut a slab.above; vrstvy přijdou s řezem. Části obrysu desky
// pod řezem, které zakrývá stěna, se nekreslí (plan-hidden.ts).
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { cutGraphics, type ElementGraphics } from '../style/graphics.ts';
import { slabLevels } from './geometry.ts';
import { visibleLoop, type WallCover } from './plan-hidden.ts';
import type { Slab } from './types.ts';

export type SlabCut = 'below' | 'cut' | 'above';

/** Poloha desky vůči rovině řezu pohledu (výška řezu nad úrovní podlaží desky). */
export function slabCutRelation(model: Model, s: Slab, cutPlane: number): SlabCut {
  const storey = model.storeys[s.storeyId];
  const cut = (storey?.elevation ?? 0) + cutPlane;
  const lv = slabLevels(model, s);
  if (lv.top <= cut) return 'below';
  return lv.bottom >= cut ? 'above' : 'cut';
}

const ROLE: Record<SlabCut, string> = {
  below: 'deska pod řezem',
  cut: 'deska v řezu',
  above: 'deska nad řezem',
};

export function drawSlab(
  model: Model,
  s: Slab,
  cutPlane: number,
  graphics: ElementGraphics,
  covers: readonly WallCover[] = [],
): Primitive[] {
  const rel = slabCutRelation(model, s, cutPlane);
  const gx = rel === 'cut' ? cutGraphics(graphics) : graphics;
  const g = gx.effect;
  if (!g.visible) return [];
  const out: Primitive[] = [];
  if (g.fillColor && rel !== 'above') {
    out.push({
      kind: 'fill',
      polygon: s.outline,
      color: g.fillColor,
      transparency: g.transparency,
      source: { elementId: s.id, role: 'výplň desky' },
    });
  }
  // Ostrovy (sloup v místnosti) jsou konstrukce – kreslí se přes výplň; tady jen jejich obrys.
  const item = gx.item(`slab.${rel}`);
  if (!item) return out;
  const source = { elementId: s.id, role: ROLE[rel] };
  for (const loop of [s.outline, ...(s.holes ?? [])]) {
    const parts = rel === 'below' ? visibleLoop(model, s, loop, covers) : null;
    for (const points of parts ?? [loop])
      out.push({ kind: 'line', points, closed: !parts, stroke: item.stroke, source });
  }
  return out;
}
