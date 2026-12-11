// Povrchové šrafy ve 3D (navrh-povrchove-srafy 5, etapa P4): čáry vzoru na plochách těles (stejná tělesa
// jako 3D okno, už oříznutá kvádrem a řezem). Rovinné plochy se seskupí podle roviny, v rovině se sjednotí
// a vzor se spočítá jako v pohledu: svislý líc – u vodorovně (zleva při pohledu na líc), v nahoru, počátek
// levý dolní roh; šikmá plocha – u podél vrstevnice, v po spádu, počátek dolní levý roh (okap); vodorovná
// plocha shora – ukotvení prvku (deska: nejdelší hrana obrysu), jinak osy x, y. Čáry leží 2 mm před lícem
// jako spáry obkladů. Plochy natočené dolů (podhled, spodek desky) se nešrafují.
import type { Vec3 } from '../covering/frame.ts';
import { difference, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { patternSegments, type PatternPlace } from './lines.ts';
import type { SurfacePattern } from './material.ts';

/** Rovinná plocha tělesa: obrys (a díry) v prostoru, mm. */
export interface Face3 {
  readonly outer: readonly Vec3[];
  readonly holes?: readonly (readonly Vec3[])[];
}

/** Odsazení čar před líc (mm) – jako spáry obkladů (view3d/joint-lines.ts). */
export const PATTERN_OFFSET_3D = 2;

/** Pod touto složkou z je plocha natočená dolů. */
const DOWN = -0.05;
/** Nad touto složkou z je plocha vodorovná. */
const FLAT = 0.999;

/** Jednotková normála obrysu (Newell); null = bez plochy. */
function normalOf(ring: readonly Vec3[]): Vec3 | null {
  let [x, y, z] = [0, 0, 0];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length] as Vec3;
    x += (a.y - b.y) * (a.z + b.z);
    y += (a.z - b.z) * (a.x + b.x);
    z += (a.x - b.x) * (a.y + b.y);
  });
  const l = Math.hypot(x, y, z);
  return l < 1e-6 ? null : { x: x / l, y: y / l, z: z / l };
}

const dot3 = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;

interface PlaneGroup {
  readonly n: Vec3;
  readonly d: number;
  readonly faces: Face3[];
}

/** Plochy podle roviny (normála na tisíciny, vzdálenost na 0,5 mm). */
function groupByPlane(faces: readonly Face3[]): PlaneGroup[] {
  const groups = new Map<string, PlaneGroup>();
  for (const f of faces) {
    const n = normalOf(f.outer);
    const p = f.outer[0];
    if (!n || !p || n.z < DOWN) continue;
    const d = dot3(n, p);
    const key = [n.x, n.y, n.z].map((c) => Math.round(c * 1000)).join(',') + `|${Math.round(d * 2)}`;
    const g = groups.get(key) ?? { n, d, faces: [] };
    g.faces.push(f);
    groups.set(key, g);
  }
  return [...groups.values()];
}

/** Osy roviny: u vodorovně (vpravo při pohledu na plochu), v po spádu nahoru; vodorovná plocha = x, y. */
function axes(n: Vec3): { eu: Vec3; ev: Vec3 } {
  if (n.z > FLAT) return { eu: { x: 1, y: 0, z: 0 }, ev: { x: 0, y: 1, z: 0 } };
  const h = Math.hypot(n.x, n.y);
  return {
    eu: { x: -n.y / h, y: n.x / h, z: 0 },
    ev: { x: (-n.x / h) * n.z, y: (-n.y / h) * n.z, z: h },
  };
}

/** Ukotvení vzoru na vodorovné ploše (bod a natočení v půdorysu), např. nejdelší hrana desky. */
export interface PlanAnchor {
  readonly origin: Vec2;
  readonly angle: number;
}

function groupLines(g: PlaneGroup, pattern: SurfacePattern, anchor: PlanAnchor | null, out: number[]) {
  const { eu, ev } = axes(g.n);
  const flat = g.n.z > FLAT;
  const to2 = (p: Vec3): Vec2 => ({ x: dot3(p, eu), y: dot3(p, ev) });
  const rings = g.faces.map((f) => f.outer.map(to2));
  const holes = g.faces.flatMap((f) => (f.holes ?? []).map((h) => h.map(to2)));
  const polys: PlanePolygon[] = difference(unionRings(rings), holes);
  if (!polys.length) return;
  const pts = polys.flatMap((p) => p.outer);
  const corner = { x: Math.min(...pts.map((p) => p.x)), y: Math.min(...pts.map((p) => p.y)) };
  const place: PatternPlace =
    flat && anchor
      ? { origin: anchor.origin, angle: anchor.angle + pattern.angle }
      : { origin: corner, angle: pattern.angle };
  // Bod roviny posunutý o odsazení po normále: p = u · eu + v · ev + w · n (osy jsou ortonormální).
  const w = flat ? g.d / g.n.z + PATTERN_OFFSET_3D : g.d + PATTERN_OFFSET_3D;
  const at = (p: Vec2) =>
    flat
      ? [p.x, p.y, w]
      : [
          p.x * eu.x + p.y * ev.x + w * g.n.x,
          p.x * eu.y + p.y * ev.y + w * g.n.y,
          p.x * eu.z + p.y * ev.z + w * g.n.z,
        ];
  for (const s of patternSegments(polys, pattern.hatch, place)) out.push(...at(s.a), ...at(s.b));
}

/**
 * Úsečky povrchové šrafy na plochách jednoho materiálu prvku: [x, y, z, x, y, z, …] v mm. `anchor` ukotví
 * vzor na vodorovné ploše shora (jinak levý dolní roh).
 */
export function patternLines3d(
  faces: readonly Face3[],
  pattern: SurfacePattern,
  anchor: PlanAnchor | null = null,
): number[] {
  const out: number[] = [];
  for (const g of groupByPlane(faces)) groupLines(g, pattern, anchor, out);
  return out;
}
