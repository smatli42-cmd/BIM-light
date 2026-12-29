// Zaklopení šikminy (připomínka uživatele 2026-12-11): šikmý dílec rovnoběžný se šikminou, který skříň pod
// střechou nahoře uzavře. Je odvozený (základ 4 – geometrie k hostiteli): leží nad korpusem (bez dvířek a lišt)
// všude, kde by šikmina zaklopením ubrala z korpusu (spodní líc zaklopení pod vrškem skříně); horní líc
// na šikmině, nad vršek skříně netrčí; tloušťka z role „zaklopení“.
import { isFront } from './roles.ts';
import type { Vec3 } from '../covering/frame.ts';
import { leftNormal, norm, type Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';
import { convexParts } from '../stair/polyline.ts';
import { p3, prism } from '../stair/prism.ts';
import { roofPrisms } from '../wall-roof/prisms.ts';
import { flatPlane, zAt, type RoofFace, type ZPlane } from '../wall-roof/underside.ts';
import { clipBelow } from './clip.ts';
import { boxOutline, cabinetBox, type CabinetFrame } from './frame.ts';
import { along, lowered } from './slope.ts';
import type { Cabinet } from './types.ts';

const EPS = 0.5;

/** Dílce mimo korpus, nad které zaklopení nesahá (krycí deska, dolištování ke stěně a stropu). */
const BESIDE: ReadonlySet<string> = new Set(['cover', 'filler']);

/** Kus zaklopení: těleso, půdorys a rozměry přířezu (délka po vrstevnici, šířka po spádu, mm). */
export interface CoverPiece {
  readonly faces: Vec3[][];
  readonly polygon: Vec2[];
  readonly length: number;
  readonly width: number;
  readonly thickness: number;
}

/** Konvexní mnohoúhelník oříznutý polorovinou h(p) ≥ 0. */
function clipHalf(poly: readonly Vec2[], h: (p: Vec2) => number): Vec2[] {
  const out: Vec2[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length] as Vec2;
    const [ha, hb] = [h(a), h(b)];
    if (ha >= 0) out.push(a);
    if (ha >= 0 !== hb >= 0) {
      const t = ha / (ha - hb);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  });
  return out;
}

const extent = (pts: readonly Vec2[], o: Vec2, axis: Vec2) => {
  const v = pts.map((p) => along(o, axis, p));
  return Math.max(...v) - Math.min(...v);
};

function piece(f: CabinetFrame, region: Vec2[], pl: ZPlane, t: number, top: number): CoverPiece | null {
  const tv = t * Math.hypot(1, pl.a, pl.b);
  const grad = Math.hypot(pl.a, pl.b);
  const up = grad > 1e-6 ? norm({ x: pl.a, y: pl.b }) : f.ey;
  const contour = leftNormal(up);
  const o = region[0] as Vec2;
  const faces = clipBelow(
    prism(
      region.map((p) => p3(p, zAt(pl, p) - tv)),
      region.map((p) => p3(p, zAt(pl, p))),
    ),
    flatPlane(top),
  );
  if (!faces) return null;
  return {
    faces,
    polygon: region,
    length: Math.round(extent(region, o, contour)),
    width: Math.round(extent(region, o, up) * Math.hypot(1, grad)),
    thickness: t,
  };
}

/** Kusy zaklopení skříně pod plochami šikminy `faces` (horní líc zaklopení). */
export function coverPieces(
  f: CabinetFrame,
  c: Cabinet,
  faces: readonly RoofFace[],
  t: number,
): CoverPiece[] {
  const body = c.boards.filter((b) => !isFront(b) && !BESIDE.has(b.role));
  if (!faces.length || !body.length || t <= 0) return [];
  const k = cabinetBox(c, body);
  const [z0, z1] = [f.z0 + k.z, f.z0 + k.z + k.dz];
  const out: CoverPiece[] = [];
  // Rovný vršek `z0` = mimo půdorys střechy (terasa, zahrada) hranol nevznikne: zaklopení tam není.
  for (const p of roofPrisms(faces, [boxOutline(f, k)], z0, z0, 0))
    for (const q of convexParts(p.polygon)) {
      const bottom = lowered(p.top, t);
      const under = clipHalf(q, (x) => z1 - EPS - zAt(bottom, x));
      const region = clipHalf(under, (x) => zAt(bottom, x) - z0);
      const one = region.length >= 3 && Math.abs(signedArea(region)) > 100 && piece(f, region, p.top, t, z1);
      if (one) out.push(one);
    }
  return out;
}
