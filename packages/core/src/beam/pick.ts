// Výběr trámů v půdorysu (S4a, pravidla-interakce: Výběr): klik do obrysu trámu nebo k jeho hraně, rámeček
// (zleva celý obrys uvnitř, zprava stačí dotyk – celá vazba krovu se vybere křížovým rámečkem přes vazbu).
import { dist, dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { isSelectable } from '../view/draw-view.ts';
import type { View } from '../view/types.ts';
import { beamPlanOutline } from './draw.ts';
import { beamSolid } from './geometry.ts';
import { allBeams } from './queries.ts';
import type { Beam } from './types.ts';

/** Trámy podlaží pohledu, které jde vybrat (vrstva Krov viditelná a odemčená, hlavní model). */
export const selectableBeams = (model: Model, view: View): Beam[] =>
  allBeams(model).filter((b) => b.variant.kind === 'main' && isSelectable(model, view, b.id));

/** Obrys trámu v půdorysu. */
export const beamOutline = (model: Model, b: Beam): Vec2[] => beamPlanOutline(beamSolid(model, b));

function segDist(p: Vec2, a: Vec2, b: Vec2): number {
  const d = sub(b, a);
  const l2 = dot(d, d);
  const t = l2 > 0 ? Math.max(0, Math.min(1, dot(sub(p, a), d) / l2)) : 0;
  return dist(p, { x: a.x + d.x * t, y: a.y + d.y * t });
}

const area = (poly: readonly Vec2[]) =>
  Math.abs(
    poly.reduce((s, a, i) => {
      const b = poly[(i + 1) % poly.length] as Vec2;
      return s + a.x * b.y - b.x * a.y;
    }, 0),
  ) / 2;

/** Vzdálenost bodu od obrysu (0 = uvnitř konvexního obrysu proti směru hodin). */
function outlineDist(p: Vec2, poly: readonly Vec2[]): number {
  if (poly.length < 3) return Infinity;
  const edges = poly.map((a, i) => [a, poly[(i + 1) % poly.length] as Vec2] as const);
  const inside = edges.every(([a, b]) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= 0);
  return inside ? 0 : Math.min(...edges.map(([a, b]) => segDist(p, a, b)));
}

/**
 * Trámy pod bodem (do tolerance), nejbližší první; ze stejně blízkých (uvnitř) ten, jehož osa je k bodu
 * nejblíž (překrývající se trámy krovu v půdorysu – Tab / další klik vybere další); sloupek, do kterého se
 * kliklo, je první.
 */
export function beamsAt(model: Model, view: View, p: Vec2, tol: number): Id[] {
  return (
    selectableBeams(model, view)
      .map((b) => {
        const s = beamSolid(model, b);
        const o = beamOutline(model, b);
        const d = outlineDist(p, o);
        // Svislý prvek (sloupek), do jehož průřezu se kliklo, má přednost (připomínka uživatele 2026-11-29:
        // sloupek pod vaznicí nešel vybrat, rozhodovala bližší osa vaznice); další jsou na Tab.
        const post = d === 0 && Math.hypot(s.axis.b.x - s.axis.a.x, s.axis.b.y - s.axis.a.y) < 1 ? 0 : 1;
        return { id: b.id, d, post, axis: segDist(p, s.axis.a, s.axis.b), area: area(o) };
      })
      .filter((x) => x.d <= tol)
      // Při shodě menší prvek (pásek na vaznici) – ten se jinak vybrat nedá.
      .sort((a, b) => a.d - b.d || a.post - b.post || a.axis - b.axis || a.area - b.area)
      .map((x) => x.id)
  );
}
