// Zakončení trámu podle střechy a do rohu (požadavek uživatele 2026-11-28; tesařské programy – zakončení
// k rovině, Revit „Oříznout / prodloužit do rohu“): roviny řezu se počítají vždy z aktuální střechy
// a os trámů, takže konec sleduje změnu sklonu, přesahu i posun druhého trámu (uložený vztah, základ 24).
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import type { Roof } from '../roof/types.ts';
import { add3, cross3, dot3, len3, mul3, norm3, sub3, type Plane } from './vec3.ts';

const UP: Vec3 = { x: 0, y: 0, z: 1 };

function roofOf(m: Model, id: string): Roof | undefined {
  const el = m.elements[id];
  return el?.category === 'roof' ? el : undefined;
}

/** Svislá rovina přes úsečku (štít, hřeben, nároží, úžlabí, svislý řez okapu). */
function verticalThrough(a: Vec3, b: Vec3): Plane | null {
  const n = cross3(sub3(b, a), UP);
  return len3(n) < 1e-6 ? null : { p: a, n: norm3(n) };
}

/**
 * Roviny řezu „podle střechy“: okap podle úhlu okapu střechy (svisle / kolmo k rovině / vodorovně) přes
 * okapovou hranu referenční roviny (spodní líc krokví) s přesahem, štítová hrana, hřeben, nároží a úžlabí
 * svislou rovinou. Konec trámu se ořízne k té, kterou osa protne nejblíž.
 */
export function roofEdgePlanes(m: Model, roofId: string): Plane[] {
  const r = roofOf(m, roofId);
  if (!r) return [];
  const g = roofGeometry(m, r);
  return g.lines.flatMap((l): Plane[] => {
    if (l.kind !== 'eave' || r.eaveCut === 'vertical')
      return verticalThrough(l.a, l.b) ? [verticalThrough(l.a, l.b) as Plane] : [];
    if (r.eaveCut === 'horizontal') return [{ p: l.a, n: UP }];
    const plane = g.planes.find((p) => p.edge === l.planes[0]);
    if (!plane) return [];
    const n = cross3(plane.normal, sub3(l.b, l.a));
    return len3(n) < 1e-6 ? [] : [{ p: l.a, n: norm3(n) }];
  });
}

/** Roviny střechy v referenční rovině (spodní líc nosné vrstvy = krokví) – sloupek, pásek k rovině. */
export function roofPlanePlanes(m: Model, roofId: string): Plane[] {
  const r = roofOf(m, roofId);
  if (!r) return [];
  return roofGeometry(m, r).planes.flatMap((p) => (p.polygon[0] ? [{ p: p.polygon[0], n: p.normal }] : []));
}

/** Osa trámu v absolutních souřadnicích. */
function axisOf(m: Model, id: string): { a: Vec3; b: Vec3 } | null {
  const el = m.elements[id];
  if (el?.category !== 'beam') return null;
  const e = m.storeys[el.storeyId]?.elevation ?? 0;
  return { a: { ...el.start, z: el.start.z + e }, b: { ...el.end, z: el.end.z + e } };
}

/** Nejbližší body dvou přímek (mimoběžky): parametry s, t na p + u·s a q + v·t. */
export function closestOnLines(p: Vec3, u: Vec3, q: Vec3, v: Vec3): { s: number; t: number } | null {
  const w = sub3(p, q);
  const [a, b, c, d, e] = [dot3(u, u), dot3(u, v), dot3(v, v), dot3(u, w), dot3(v, w)];
  const den = a * c - b * b;
  if (Math.abs(den) < 1e-9 * a * c) return null;
  return { s: (b * e - c * d) / den, t: (a * e - b * d) / den };
}

/** Pokos: rovina v ose úhlu mezi koncem trámu (směr ven `out`) a druhým trámem, přes průsečík os. */
export function miterPlane(m: Model, p0: Vec3, out: Vec3, otherId: string): Plane | null {
  const o = axisOf(m, otherId);
  if (!o) return null;
  const v = sub3(o.b, o.a);
  const hit = closestOnLines(p0, out, o.a, v);
  if (!hit) return null;
  const corner = add3(p0, mul3(out, hit.s));
  const q = add3(o.a, mul3(v, hit.t));
  const mid = mul3(add3(corner, q), 0.5);
  // Směr druhého trámu ke společnému rohu (od jeho vzdálenějšího konce).
  const far = len3(sub3(o.a, q)) > len3(sub3(o.b, q)) ? o.a : o.b;
  const o2 = norm3(sub3(q, far));
  const n = sub3(out, o2);
  return len3(n) < 1e-6 ? null : { p: mid, n: norm3(n) };
}
