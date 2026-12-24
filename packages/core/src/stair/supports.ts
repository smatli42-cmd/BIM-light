// Podpory ocelového schodiště (katalog-schodiste 9b, etapa S5a): sloupek pod podestou / ramenem a betonové
// patky. Díly schodiště (rozhodnutí S1 17), ne samostatné prvky: jdou s ním a počítají se z modelu (základ 4).
// - Sloupek: profil z typů trámů (ocelové profily K3; bez typu jekl 100/100/5), osa ve svislé ose bodu `point`,
//   spodek o `bottomOffset` pod nástupem, vršek na spodním líci schodiště nad bodem (rám podesty, schodnice,
//   deska) – svislý paprsek proti spodním plochám těles schodiště. Natočený podle prvního ramene.
// - Patka sloupku (footing: true): betonový blok 500 × 500 × 800 pod spodkem sloupku (nezámrzná hloubka).
// - Patka pod nástupem (`startFooting`): blok délky napříč ramenem × šířky ve směru výstupu × výšky, horní líc
//   = nástup, začíná 100 mm před první podstupnicí (Rozhodl Code, k potvrzení).
import { profileParts, type BeamProfile } from '../beam/profile.ts';
import type { Vec3 } from '../covering/frame.ts';
import { add, dist, leftNormal, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import type { StairGeometry } from './geometry.ts';
import { p3, prism } from './prism.ts';
import type { StairSolid } from './solids.ts';
import type { Stair } from './types.ts';

/** Výchozí profil sloupku bez typu trámu: jekl 100/100/5. */
export const DEFAULT_SUPPORT_PROFILE = {
  name: 'Jekl 100/100/5',
  width: 100,
  height: 100,
  profile: { kind: 'rhs', t: 5 } as BeamProfile,
};
/** Patka pod sloupkem: půdorys a hloubka (mm). */
export const SUPPORT_FOOTING = { size: 500, depth: 800 } as const;
/** Patka pod nástupem začíná před první podstupnicí (mm). */
export const START_FOOTING_FRONT = 100;
/** Výchozí odsazení osy nového sloupku od hran podesty (mm): líc jeklu 100 v líci podesty, pod rámem. */
export const SUPPORT_CORNER_INSET = 50;

export interface SupportFooting {
  readonly outline: readonly Vec2[];
  readonly bottom: number;
  readonly top: number;
}

export interface SupportPart {
  readonly index: number;
  readonly point: Vec2;
  /** Profil v půdorysu: konvexní části (obdélníky) a obrys b × h. */
  readonly parts: readonly (readonly Vec2[])[];
  readonly outline: readonly Vec2[];
  readonly label: string;
  readonly materialId: Id | null;
  readonly bottom: number;
  /** Spodní líc schodiště nad bodem; null = sloupek neleží pod schodištěm. */
  readonly top: number | null;
  readonly footing: SupportFooting | null;
}

/** Natočený obdélník: střed, směr délky d, délka × šířka. */
export function orientedRect(c: Vec2, d: Vec2, along: number, across: number, front = along / 2): Vec2[] {
  const n = leftNormal(d);
  const at = (u: number, v: number) => add(add(c, mul(d, u)), mul(n, v));
  return [
    at(-front, -across / 2),
    at(along - front, -across / 2),
    at(along - front, across / 2),
    at(-front, across / 2),
  ];
}

function distToPolygon(p: Vec2, poly: readonly Vec2[]): number {
  let best = Infinity;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length] as Vec2;
    const ab = sub(b, a);
    const t = Math.max(
      0,
      Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / (ab.x ** 2 + ab.y ** 2 || 1)),
    );
    best = Math.min(best, dist(p, add(a, mul(ab, t))));
  });
  return best;
}

/** Nejnižší spodní plocha těles nad bodem p (svislý paprsek); tolerance = půl profilu u okraje. */
export function undersideAt(
  solids: readonly StairSolid[],
  p: Vec2,
  tol: number,
  above: number,
): number | null {
  let best: number | null = null;
  for (const s of solids)
    for (const f of s.faces) {
      const [a, b, c] = f as [Vec3, Vec3, Vec3];
      const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
      const v = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
      const nx = u.y * v.z - u.z * v.y;
      const ny = u.z * v.x - u.x * v.z;
      const nz = u.x * v.y - u.y * v.x;
      if (nz >= -1e-9 * Math.hypot(nx, ny, nz)) continue;
      const flat = f.map((q) => ({ x: q.x, y: q.y }));
      if (!pointInPolygon(p, flat) && distToPolygon(p, flat) > tol) continue;
      const z = a.z - (nx * (p.x - a.x) + ny * (p.y - a.y)) / nz;
      if (z > above && (best === null || z < best)) best = z;
    }
  return best;
}

/** Beton patek schodiště z knihovny; null = projekt ho nemá (pak materiál schodiště). */
export const concreteId = (m: Model): Id | null =>
  Object.values(m.materials).find((x) => x.source?.itemId === 'concrete')?.id ?? null;

/** Profil sloupku: typ trámu, nebo výchozí jekl. */
function profileOf(m: Model, beamTypeId: Id | null) {
  const t = beamTypeId ? m.beamTypes[beamTypeId] : undefined;
  return t
    ? { name: t.name, width: t.width, height: t.height, profile: t.profile, materialId: t.materialId }
    : { ...DEFAULT_SUPPORT_PROFILE, materialId: null };
}

/** Sloupky schodiště spočítané z modelu (`body` = tělesa schodiště bez podpor). */
export function supportParts(
  m: Model,
  s: Stair,
  g: StairGeometry,
  body: readonly StairSolid[],
): SupportPart[] {
  const d = g.layout.runs[0]?.dir ?? { x: 1, y: 0 };
  const n = leftNormal(d);
  return s.supports.map((x, index) => {
    const pr = profileOf(m, x.beamTypeId);
    const local = (px: number, py: number) =>
      add(add(x.point, mul(d, px - pr.width / 2)), mul(n, py - pr.height / 2));
    const parts = profileParts(pr.profile, pr.width, pr.height).map(([x0, y0, x1, y1]) => [
      local(x0, y0),
      local(x1, y0),
      local(x1, y1),
      local(x0, y1),
    ]);
    const bottom = g.bottom - x.bottomOffset;
    const top = undersideAt(body, x.point, Math.max(pr.width, pr.height) / 2, bottom + 10);
    const F = SUPPORT_FOOTING;
    return {
      index,
      point: x.point,
      parts,
      outline: orientedRect(x.point, d, pr.width, pr.height),
      label: pr.name,
      materialId: pr.materialId ?? g.type.stringers.materialId ?? g.type.materialId,
      bottom,
      top,
      footing: x.footing
        ? { outline: orientedRect(x.point, d, F.size, F.size), bottom: bottom - F.depth, top: bottom }
        : null,
    };
  });
}

/** Patka pod nástupem prvního ramene; null = schodiště stojí na podlaze. */
export function startFootingOf(s: Stair, g: StairGeometry): SupportFooting | null {
  const f = s.startFooting;
  const run = g.layout.runs[0];
  if (!f || !run) return null;
  return {
    outline: orientedRect(run.start, run.dir, f.width, f.length, START_FOOTING_FRONT),
    bottom: g.bottom - f.height,
    top: g.bottom,
  };
}

const block = (o: readonly Vec2[], z0: number, z1: number) =>
  prism(
    o.map((p) => p3(p, z0)),
    o.map((p) => p3(p, z1)),
  );

/** Tělesa podpor a patek (klíče support:i:j, support:i:footing, footing:start). */
export function supportSolids(
  m: Model,
  s: Stair,
  g: StairGeometry,
  body: readonly StairSolid[],
): StairSolid[] {
  const concrete = concreteId(m) ?? g.type.materialId;
  const out: StairSolid[] = [];
  for (const sp of supportParts(m, s, g, body)) {
    const key = `support:${sp.index + 1}`;
    if (sp.top !== null) {
      const top = sp.top;
      sp.parts.forEach((o, j) =>
        out.push({ key: `${key}:${j + 1}`, faces: block(o, sp.bottom, top), materialId: sp.materialId }),
      );
    }
    if (sp.footing)
      out.push({
        key: `${key}:footing`,
        faces: block(sp.footing.outline, sp.footing.bottom, sp.footing.top),
        materialId: concrete,
      });
  }
  const sf = startFootingOf(s, g);
  if (sf)
    out.push({ key: 'footing:start', faces: block(sf.outline, sf.bottom, sf.top), materialId: concrete });
  return out;
}

/** Výchozí bod nového sloupku: vnější roh první podesty (nejdál od konců ramen), 50 mm od obou hran. */
export function defaultSupportPoint(g: StairGeometry): Vec2 | null {
  const l = g.layout.landings[0];
  if (!l) return null;
  const ends = g.layout.runs.flatMap((r) => [r.start, add(r.start, mul(r.dir, r.treads * r.going))]);
  const far = (p: Vec2) => Math.min(...ends.map((e) => dist(e, p)));
  const corner = l.outline.reduce((a, p) => (far(p) > far(a) + 1e-6 ? p : a));
  const c = mul(
    l.outline.reduce((a, p) => add(a, p), { x: 0, y: 0 }),
    1 / l.outline.length,
  );
  const k = SUPPORT_CORNER_INSET * Math.SQRT2;
  const q = add(corner, mul(norm(sub(c, corner)), k));
  return { x: Math.round(q.x), y: Math.round(q.y) };
}
