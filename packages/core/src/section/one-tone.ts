// Šedý řez bez čar uvnitř (přání uživatele 2027-01-02): sada, která vrstvy ani šrafy nekreslí (Studie), ukazuje řezanou
// stavbu jako jednu plochu. Čára, která má po obou stranách řezanou zeď, desku nebo střechu stejné barvy, v ní jen ruší:
// obrys zdi zasahující do skladby střechy, spára zdi se stropem. Trámy si obrys drží, hranice etap zůstane.
import type { Primitive } from '../drawing/primitives.ts';
import { pointInPolygon } from '../geometry/inside.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { CutItem } from './items.ts';
import { statusOf } from './joins.ts';
import { crossings } from './occlude.ts';
import { simplePieces } from './pieces.ts';

const KINDS = new Set(['wall', 'slab', 'roof']);
const SEEN = new Set(['pohledová hrana', 'zakrytá hrana']);
/** Jak daleko od čáry se na obou stranách zkouší výplň (mm); menší mezera mezi kusy je zaokrouhlení. */
const SIDE = 0.3;
/** Kratší zbytek rozdělené čáry (mm) by byl jen tečka. */
const CRUMB = 1;

interface Zone {
  /** Barva a etapa: jen stejné dvě strany jsou jedna plocha. */
  readonly tone: string;
  readonly polygon: readonly Vec2[];
  readonly min: Vec2;
  readonly max: Vec2;
}

/** Řezané plochy bez vrstev a šraf. */
function zonesOf(m: Model, items: readonly CutItem[]): Zone[] {
  return items.flatMap((it) => {
    const { look, g } = it;
    if (!KINDS.has(m.elements[it.elementId]?.category ?? '') || !look) return [];
    if (look.layer || look.core || look.hatch || g.fillColor === null) return [];
    const tone = `${g.fillColor}|${g.transparency}|${statusOf(m, it.elementId)}`;
    return it.pieces.flatMap((p) =>
      p.shapes.flatMap(simplePieces).map((polygon): Zone => {
        const [xs, ys] = [polygon.map((q) => q.x), polygon.map((q) => q.y)];
        const min = { x: Math.min(...xs), y: Math.min(...ys) };
        return { tone, polygon, min, max: { x: Math.max(...xs), y: Math.max(...ys) } };
      }),
    );
  });
}

const holds = (z: Zone, q: Vec2): boolean =>
  q.x >= z.min.x && q.x <= z.max.x && q.y >= z.min.y && q.y <= z.max.y && pointInPolygon(q, z.polygon);

/** Všechny plochy v bodě: kde se zeď a střecha překrývají, leží v něm obě a hranice jejich etap je vidět. */
const tones = (zones: readonly Zone[], q: Vec2): string =>
  [...new Set(zones.filter((z) => holds(z, q)).map((z) => z.tone))].sort().join('/');

/** Části úsečky, které nemají po obou stranách tutéž plochu; null = celá úsečka zůstane. */
function outer(a: Vec2, b: Vec2, zones: readonly Zone[]): [Vec2, Vec2][] | null {
  const near = zones.filter(
    (z) =>
      Math.max(a.x, b.x) >= z.min.x - SIDE &&
      Math.min(a.x, b.x) <= z.max.x + SIDE &&
      Math.max(a.y, b.y) >= z.min.y - SIDE &&
      Math.min(a.y, b.y) <= z.max.y + SIDE,
  );
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (!near.length || len < 1e-9) return null;
  const n = { x: (-(b.y - a.y) / len) * SIDE, y: ((b.x - a.x) / len) * SIDE };
  const side = (q: Vec2, k: number): Vec2 => ({ x: q.x + n.x * k, y: q.y + n.y * k });
  const rings = near.map((z) => z.polygon);
  const ts = [0, 1, ...[1, -1].flatMap((k) => crossings(side(a, k), side(b, k), rings))].sort(
    (x, y) => x - y,
  );
  const at = (t: number): Vec2 =>
    t === 0 ? a : t === 1 ? b : { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  const out: [number, number][] = [];
  let gone = false;
  for (let i = 0; i + 1 < ts.length; i++) {
    const [t0, t1] = [ts[i] as number, ts[i + 1] as number];
    if (t1 - t0 < 1e-9) continue;
    const q = at((t0 + t1) / 2);
    const tone = tones(near, side(q, 1));
    const inner = tone !== '' && tone === tones(near, side(q, -1));
    const last = out.at(-1);
    if (inner) gone = true;
    else if (last && t0 - last[1] < 1e-9) last[1] = t1;
    else out.push([t0, t1]);
  }
  return gone ? out.map(([t0, t1]) => [at(t0), at(t1)]) : null;
}

/** Lomená čára bez částí uvnitř jedné plochy; zbylé úsečky se skládají zpátky do lomených čar. */
function cutLine(p: Extract<Primitive, { kind: 'line' }>, zones: readonly Zone[]): Primitive[] {
  const pts = p.closed ? [...p.points, p.points[0] as Vec2] : p.points;
  const segs = pts.slice(1).map((b, i) => [pts[i] as Vec2, b] as const);
  const parts = segs.map(([a, b]) => outer(a, b, zones));
  if (parts.every((x) => x === null)) return [p];
  const runs: Vec2[][] = [];
  parts.forEach((x, i) => {
    for (const [a, b] of x ?? [segs[i] as readonly [Vec2, Vec2]]) {
      const last = runs.at(-1);
      if (last && last.at(-1) === a) last.push(b);
      else runs.push([a, b]);
    }
  });
  // Uzavřený obrys: konec navazuje na začátek.
  const [first, last] = [runs[0], runs.at(-1)];
  if (p.closed && first && last && first !== last && last.at(-1) === first[0]) {
    last.push(...first.slice(1));
    runs.shift();
  }
  const long = (r: readonly Vec2[]) =>
    r.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - (r[i] as Vec2).x, q.y - (r[i] as Vec2).y), 0) >=
    CRUMB;
  return runs.filter(long).map((points): Primitive => ({ ...p, points, closed: false }));
}

/** Čáry řezu bez těch, které leží uvnitř jedné šedé plochy; kresba s vrstvami nebo šrafou se nemění. */
export function withoutInnerLines(
  m: Model,
  items: readonly CutItem[],
  prims: readonly Primitive[],
): Primitive[] {
  const zones = zonesOf(m, items);
  if (!zones.length) return [...prims];
  const own = (id: string | undefined) => KINDS.has(m.elements[id ?? '']?.category ?? '');
  return prims.flatMap((p) => {
    if (p.kind !== 'line' || p.points.length < 2) return [p];
    const { role, elementId } = p.source;
    return SEEN.has(role) || (role === 'obrys' && own(elementId)) ? cutLine(p, zones) : [p];
  });
}
