// 3D tělesa okna / dveří (katalog okna-dveře 19): rám, sloupky a příčky, křídla, sklo, dveřní křídlo,
// parapety, práh a zábradlí jako obecná tělesa (trojúhelníky v mm, souřadnice modelu). Tvar pole je
// konvexní mnohoúhelník v rovině okna vytažený do hloubky stěny. Počítá se z modelu, nic se neukládá.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { hasSash } from '../panel-grid/types.ts';
import { frameInner, frameOuter, sashInner, shapedGrid, viewedType } from './outline.ts';
import { fillPlace, worldPoint, type FillPlace } from './place.ts';
import { rectPolygon } from './shape.ts';

export type FillPartRole =
  'frame' | 'bar' | 'sash' | 'glass' | 'leaf' | 'sill' | 'threshold' | 'railing' | 'hardware';

/** Výchozí barvy částí, které typ neurčuje (sklo, parapety, zábradlí) – jediné místo. */
export const FILL_COLORS = {
  glass: '#a9cfe8',
  innerSill: '#f1f1ef',
  outerSill: '#9aa0a6',
  railing: '#4a4a4a',
  hardware: '#8f9499',
};
export const GLASS_OPACITY = 0.35;

export interface FillPart {
  readonly role: FillPartRole;
  readonly color: string;
  readonly opacity: number;
  /** Trojúhelníky [x, y, z, …] (mm). */
  readonly mesh: number[];
  /** Hrany jako úsečky [x, y, z, x, y, z, …]. */
  readonly edges: number[];
}

/** Hranol z konvexního mnohoúhelníku v rovině okna (x, z) mezi hloubkami va a vb. */
function prism(
  p: FillPlace,
  poly: readonly Vec2[],
  va: number,
  vb: number,
): { mesh: number[]; edges: number[] } {
  const a = poly.map((q) => worldPoint(p, q.x, va, q.y));
  const b = poly.map((q) => worldPoint(p, q.x, vb, q.y));
  const mesh: number[] = [];
  const edges: number[] = [];
  const n = poly.length;
  for (let i = 1; i + 1 < n; i++) {
    mesh.push(...(a[0] as number[]), ...(a[i + 1] as number[]), ...(a[i] as number[]));
    mesh.push(...(b[0] as number[]), ...(b[i] as number[]), ...(b[i + 1] as number[]));
  }
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    const [a0, a1, b0, b1] = [a[i], a[k], b[i], b[k]] as number[][];
    mesh.push(...(a0 as number[]), ...(a1 as number[]), ...(b1 as number[]));
    mesh.push(...(a0 as number[]), ...(b1 as number[]), ...(b0 as number[]));
    edges.push(...(a0 as number[]), ...(a1 as number[]), ...(b0 as number[]), ...(b1 as number[]));
    if (n <= 8) edges.push(...(a0 as number[]), ...(b0 as number[]));
  }
  return { mesh: outward(mesh), edges };
}

/** Trojúhelníky uzavřeného tělesa natočené ven (kladný objem) – podle zrcadlení a strany se pořadí mění. */
function outward(mesh: number[]): number[] {
  const [ox, oy, oz] = [mesh[0] ?? 0, mesh[1] ?? 0, mesh[2] ?? 0];
  let vol = 0;
  for (let i = 0; i + 8 < mesh.length; i += 9) {
    const [ax, ay, az] = [
      (mesh[i] as number) - ox,
      (mesh[i + 1] as number) - oy,
      (mesh[i + 2] as number) - oz,
    ];
    const [bx, by, bz] = [
      (mesh[i + 3] as number) - ox,
      (mesh[i + 4] as number) - oy,
      (mesh[i + 5] as number) - oz,
    ];
    const [cx, cy, cz] = [
      (mesh[i + 6] as number) - ox,
      (mesh[i + 7] as number) - oy,
      (mesh[i + 8] as number) - oz,
    ];
    vol += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  if (vol >= 0) return mesh;
  const out = [...mesh];
  for (let i = 0; i + 8 < out.length; i += 9)
    for (let k = 0; k < 3; k++)
      [out[i + 3 + k], out[i + 6 + k]] = [out[i + 6 + k] as number, out[i + 3 + k] as number];
  return out;
}

const area = (poly: readonly Vec2[]) =>
  Math.abs(
    poly.reduce(
      (s, a, i) =>
        s + a.x * (poly[(i + 1) % poly.length] as Vec2).y - (poly[(i + 1) % poly.length] as Vec2).x * a.y,
      0,
    ),
  ) / 2;

/** Prstenec mezi vnějším a vnitřním obrysem (stejný počet bodů) po čtyřúhelnících. */
function ring(p: FillPlace, outer: readonly Vec2[], inner: readonly Vec2[], va: number, vb: number) {
  const mesh: number[] = [];
  const edges: number[] = [];
  outer.forEach((o, i) => {
    const k = (i + 1) % outer.length;
    const quad = [o, outer[k] as Vec2, inner[k] as Vec2, inner[i] as Vec2];
    if (area(quad) < 1) return;
    const r = prism(p, quad, va, vb);
    mesh.push(...r.mesh);
    edges.push(...r.edges);
  });
  return { mesh, edges };
}

export function part(
  role: FillPartRole,
  color: string,
  g: { mesh: number[]; edges: number[] },
  opacity = 1,
): FillPart {
  return { role, color, opacity, ...g };
}

function panelParts(p: FillPlace, d0: number, d1: number): FillPart[] {
  const t = p.type;
  const color = t.frame.color;
  const mid = (d0 + d1) / 2;
  const glass = (poly: Vec2[]) =>
    part('glass', FILL_COLORS.glass, prism(p, poly, mid - 12, mid + 12), GLASS_OPACITY);
  return shapedGrid(viewedType(t, p.fill.mirror, p.width, p.height)).panels.flatMap((sp) => {
    const fill = sp.panel.fill;
    if (fill === 'none') return [];
    const solidLeaf = fill === 'solid';
    if (!hasSash(sp.panel.op))
      return [solidLeaf ? part('leaf', color, prism(p, sp.polygon, mid - 20, mid + 20)) : glass(sp.polygon)];
    if (solidLeaf) return [part('leaf', color, prism(p, sp.polygon, d1 - t.door.leaf, d1))];
    if (t.frame.sash <= 0) return [glass(sp.polygon)];
    const inner = sashInner(sp.polygon, t.frame.sash);
    return [part('sash', color, ring(p, sp.polygon, inner, d0 + 10, d1)), glass(inner)];
  });
}

export const box = (p: FillPlace, x0: number, x1: number, v0: number, v1: number, z0: number, z1: number) =>
  prism(p, rectPolygon({ x0, z0, x1, z1 }), v0, v1);

function extras(p: FillPlace, d0: number, d1: number): FillPart[] {
  const t = p.type;
  const out: FillPart[] = [];
  const j = 0; // spára se nekreslí (pokyn uživatele 2026-11-30)
  if (t.kind === 'window' && p.opening.sill > 0) {
    if (t.sills.inner.on)
      out.push(
        part(
          'sill',
          FILL_COLORS.innerSill,
          box(p, -20, p.width + 20, d1, p.thickness + t.sills.inner.overhang, j - t.sills.inner.thickness, j),
        ),
      );
    if (t.sills.outer.on)
      out.push(
        part(
          'sill',
          FILL_COLORS.outerSill,
          box(p, -20, p.width + 20, -t.sills.outer.overhang, d0, j - 15, j - 5),
        ),
      );
  }
  if (t.kind === 'door' && t.door.threshold > 0)
    out.push(part('threshold', t.frame.color, box(p, j, p.width - j, d0, d1, 0, t.door.threshold)));
  if (t.railing > 0) {
    const v = d0 > 60 ? d0 / 2 : -60;
    const r = t.railing;
    const rails = [
      box(p, 0, 40, v - 20, v + 20, 0, r),
      box(p, p.width - 40, p.width, v - 20, v + 20, 0, r),
      box(p, 0, p.width, v - 25, v + 25, r - 40, r),
      box(p, 0, p.width, v - 10, v + 10, r / 3 - 10, r / 3 + 10),
      box(p, 0, p.width, v - 10, v + 10, (2 * r) / 3 - 10, (2 * r) / 3 + 10),
    ];
    for (const g of rails) out.push(part('railing', FILL_COLORS.railing, g));
  }
  return out;
}

/** Tělesa výplně otvoru (prázdné, když otvor nemá okno / dveře). */
export function fillSolids(model: Model, o: Opening): FillPart[] {
  const p = fillPlace(model, o);
  return p ? fillSolidsAt(p) : [];
}

/** Tělesa výplně v dané poloze (i bez modelu – náhled v editoru okna). */
export function fillSolidsAt(p: FillPlace): FillPart[] {
  const t = p.type;
  const v = viewedType(t, p.fill.mirror, p.width, p.height);
  const d0 = p.frameDepth;
  const d1 = d0 + t.frame.depth;
  const grid = shapedGrid(v);
  return [
    part('frame', t.frame.color, ring(p, frameOuter(v), frameInner(v), d0, d1)),
    ...grid.bars.map((b) => part('bar', t.frame.color, prism(p, b.polygon, d0, d1))),
    ...panelParts(p, d0, d1),
    ...extras(p, d0, d1),
  ];
}
