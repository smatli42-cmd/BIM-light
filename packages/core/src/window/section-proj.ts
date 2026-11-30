// Okno / dveře v pohledu (fasáda) a za rovinou řezu (katalog okna-dveře 18, 20): rám, sloupky, křídla,
// sklo a parapet jako pohledové plochy v (u, z) výkresu – jen okno natočené k pohledu. Otvor ve stěně v pohledu
// má tvar okna (oblouk, kruh). Počítá se z modelu.
import { planePolygon, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { hasSash } from '../panel-grid/types.ts';
import { toFrame, type SectionFrame } from '../section/frame.ts';
import { frameInner, frameOuter, openingShape, sashInner, shapedGrid, viewedType } from './outline.ts';
import { bodyPoint, fillPlace, type FillPlace } from './place.ts';
import { rectPolygon } from './shape.ts';
import { OUTER_SILL, SILL_EXT } from './solids.ts';

/** Převod roviny okna (x, z) v hloubce v do výkresu (u, z); null = okno není natočené k pohledu. */
function mapper(p: FillPlace, f: SectionFrame, v: number): ((q: Vec2) => Vec2) | null {
  const a = toFrame(f, bodyPoint(p, 0, v));
  const b = toFrame(f, bodyPoint(p, p.width, v));
  if (Math.abs(b.u - a.u) < 0.3 * p.width) return null;
  return (q) => ({ x: toFrame(f, bodyPoint(p, q.x, v)).u, y: p.bottom + q.y });
}

/** Obrys otvoru v pohledu (tvar okna) – nebo null (okno bokem / bez výplně / obdélník). */
export function fillOpeningShape(model: Model, o: Opening, f: SectionFrame): Vec2[] | null {
  const p = fillPlace(model, o);
  if (!p || p.type.shape.kind === 'rect') return null;
  const map = mapper(p, f, 0);
  return map ? openingShape(viewedType(p.type, p.fill.mirror, p.width, p.height)).map(map) : null;
}

export interface FillElevation {
  /** Hloubka líce rámu od roviny řezu (mm). */
  readonly depth: number;
  readonly shapes: readonly PlanePolygon[];
}

const polys = (rings: readonly Vec2[][]): PlanePolygon[] =>
  rings.filter((r) => r.length >= 3).flatMap((r) => planePolygon(r));

/** Parapet na straně pohledu: leží na spodním ostění (z od 0), zapuštěný do ostění – jako ve 3D. */
function sillRings(p: FillPlace, outside: boolean): Vec2[][] {
  const s = p.type.sills;
  if (p.type.kind !== 'window' || p.opening.sill <= 0) return [];
  const z1 = outside ? (s.outer.on ? OUTER_SILL : 0) : s.inner.on ? s.inner.thickness : 0;
  return z1 > 0 ? [rectPolygon({ x0: -SILL_EXT, z0: 0, x1: p.width + SILL_EXT, z1 })] : [];
}

/** Pohledové plochy okna: rám, sloupky, křídla a sklo. */
export function fillElevation(model: Model, o: Opening, f: SectionFrame): FillElevation | null {
  const p = fillPlace(model, o);
  const part = f.parts[0];
  if (!p || !part) return null;
  // Líc rámu blíž k pohledu.
  const near = [p.frameDepth, p.frameDepth + p.type.frame.depth]
    .map((v) => ({ v, d: toFrame(f, bodyPoint(p, p.width / 2, v)).d - part.d0 }))
    .sort((a, b) => a.d - b.d)[0] as { v: number; d: number };
  if (near.d < 0) return null;
  const map = mapper(p, f, near.v);
  if (!map) return null;
  const v = viewedType(p.type, p.fill.mirror, p.width, p.height);
  const grid = shapedGrid(v);
  const rings: Vec2[][] = [frameOuter(v), frameInner(v), ...grid.bars.map((b) => b.polygon)];
  for (const sp of grid.panels)
    if (hasSash(sp.panel.op) && p.type.frame.sash > 0 && sp.panel.fill !== 'solid')
      rings.push(sp.polygon, sashInner(sp.polygon, p.type.frame.sash));
    else rings.push(sp.polygon);
  rings.push(...sillRings(p, near.v === p.frameDepth));
  return { depth: near.d, shapes: polys(rings.map((r) => r.map(map))) };
}
