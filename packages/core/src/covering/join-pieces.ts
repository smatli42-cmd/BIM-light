// Sjednocení kusů jednoho tělesa, které na sebe přesně navazují (vrstva střechy rozdělená otvorem, stropem nebo
// stěnou, nálezy ze skutečného projektu 30. 12. 2026). Kusy vznikly každý jiným řezem, takže se na šikmé společné
// hraně liší o zlomky milimetru: prosté sjednocení nechá vlasovou díru nebo dva kusy vedle sebe a řez je obtáhne
// silnou čarou. Body kusů se proto nejdřív srovnají a společné hrany rozdělí ve stejných bodech.
import { cleanRing, isSlit } from '../footing/rings.ts';
import type { Vec2 } from '../geometry/index.ts';
import { unionRings, type PlanePolygon } from './polygon.ts';

/** Vzdálenost (mm), do které jde o tentýž bod nebo o bod na hraně. */
const NEAR = 0.01;

/** Bod, který už v seznamu je (do `NEAR`), jinak se přidá. */
function shared(points: Vec2[], p: Vec2): Vec2 {
  const hit = points.find((q) => Math.abs(q.x - p.x) < NEAR && Math.abs(q.y - p.y) < NEAR);
  if (!hit) points.push(p);
  return hit ?? p;
}

/** Hrana a→b rozdělená body, které na ní leží (bez koncového). */
function split(a: Vec2, b: Vec2, points: readonly Vec2[]): Vec2[] {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const l = Math.hypot(dx, dy);
  const on = points.flatMap((p) => {
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l;
    const off = ((p.x - a.x) * dy - (p.y - a.y) * dx) / l;
    return t > NEAR && t < l - NEAR && Math.abs(off) < NEAR ? [{ p, t }] : [];
  });
  return [a, ...on.sort((x, y) => x.t - y.t).map((x) => x.p)];
}

/** Plochy kusů (bez děr) spojené v jednu; kusy, které se nedotýkají, zůstanou samostatné. */
export function joinPieces(rings: readonly (readonly Vec2[])[]): PlanePolygon[] {
  if (rings.length < 2) return unionRings(rings);
  const points: Vec2[] = [];
  const same = rings.map((r) => r.map((p) => shared(points, p)).filter((p, i, all) => p !== all.at(i - 1)));
  const cut = same
    .filter((r) => r.length >= 3)
    .map((r) => r.flatMap((a, i) => split(a, r[(i + 1) % r.length] as Vec2, points)));
  return unionRings(cut).map((p) => ({
    outer: cleanRing(p.outer),
    holes: p.holes.filter((h) => !isSlit(h)).map(cleanRing),
  }));
}
