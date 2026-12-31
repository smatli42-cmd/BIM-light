// Střecha vikýře v otvoru hlavní střechy (nálezy ze skutečného projektu 30. 12. 2026): spodní vrstvy vikýře končí ve
// zlomu tam, kde jeho nosná vrstva dosedne na nosnou vrstvu hlavní střechy (join.ts). Když otvor v hlavní střeše sahá
// výš (ručně upravený odpojený vikýř), hlavní střecha tam není a vikýř pokračuje celou skladbou až k hraně otvoru.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { clipPrismExact } from '../slab-roof/clip.ts';
import type { HalfSpace } from '../slab-roof/joint.ts';
import type { EdgeLine } from './edge-lines.ts';
import { roofHoles } from './holes.ts';
import { faceAt, roofJoinPair, type RoofJoinPair } from './join.ts';
import { roofLayerOffsets, roofLayers } from './queries.ts';
import type { BoundOverride, RoofSolid } from './solids.ts';
import type { Roof } from './types.ts';

/**
 * Jak daleko po spádu nahoru sahá otvor hlavní střechy, který končí před zlomem (otvor zkrácený v odpojeném vikýři);
 * null = otvor dojde až ke zlomu, nebo tu žádný není. Mezi jeho hranou a zlomem leží vikýř na hlavní střeše.
 */
export function shortHoleEdge(model: Model, dormer: Roof, j: RoofJoinPair): number | null {
  const link = dormer.joinRoof;
  const e = j.main.geo.edges[j.main.plane];
  if (!link || !e) return null;
  const end = j.edge.k * (e.n.x * j.edge.n.x + e.n.y * j.edge.n.y);
  const along = (ps: readonly Vec2[]) => ps.map((p) => e.d.x * p.x + e.d.y * p.y);
  const own = along(dormer.outline);
  const [s0, s1] = [Math.min(...own), Math.max(...own)];
  const front = Math.min(...dormer.outline.map((p) => e.n.x * p.x + e.n.y * p.y));
  const far = roofHoles(model, link.roofId).flatMap((h) => {
    const s = along(h);
    const v = h.map((p) => e.n.x * p.x + e.n.y * p.y);
    // Otvor vikýře zabírá většinu jeho šířky a sahá pod něj; komín ani střešní okno vedle to není.
    const wide = Math.min(...s, s1) < s1 ? Math.min(Math.max(...s), s1) - Math.max(Math.min(...s), s0) : 0;
    const top = Math.max(...v);
    return wide > (s1 - s0) / 2 && top > front + 1 && Math.min(...v) < end ? [top] : [];
  });
  const edge = far.length ? Math.max(...far) : end;
  return edge < end - 1 ? edge : null;
}

/** Střecha vikýře nad zkráceným otvorem: spodní vrstvy leží na nosné vrstvě hlavní střechy, neprostupují ji. */
export function landOnMain<T extends RoofSolid>(model: Model, roof: Roof, solids: readonly T[]): T[] {
  const j = roof.joinRoof ? roofJoinPair(model, roof) : null;
  const edge = j && j.under === null ? shortHoleEdge(model, roof, j) : null;
  if (!j || edge === null) return [...solids];
  const e = j.main.geo.edges[j.main.plane] as EdgeLine;
  const D = roofLayerOffsets(roofLayers(model, roof));
  const top = faceAt(j.main, j.main.core1);
  const cut = (s: T, hs: readonly HalfSpace[]) =>
    hs
      .reduce((ps, h) => ps.flatMap((p) => clipPrismExact(p, h)), [{ bottom: s.bottom, top: s.top }] as Pick<
        RoofSolid,
        'bottom' | 'top'
      >[])
      .map((p) => ({ ...s, ...p }));
  const before: HalfSpace = { n: { x: -e.n.x, y: -e.n.y, z: 0 }, k: -edge };
  const after: HalfSpace = { n: { x: e.n.x, y: e.n.y, z: 0 }, k: edge };
  return solids.flatMap((s) =>
    (D[s.layer] ?? 0) < j.dormer.core1 - 1e-6 ? [...cut(s, [before]), ...cut(s, [after, top])] : [s],
  );
}

/** Díly střechy vikýře od zlomu k hraně otvoru, pod nosnou vrstvou hlavní střechy; `solidsOf` = tělesa s jinou hranicí. */
export function fillMainHole(
  model: Model,
  roof: Roof,
  solidsOf: (over: BoundOverride) => RoofSolid[],
): RoofSolid[] {
  const j = roofJoinPair(model, roof);
  const link = roof.joinRoof;
  if (!j || !link || j.under !== null) return [];
  const e = j.main.geo.edges[j.main.plane] as EdgeLine;
  const up = { x: e.n.x, y: e.n.y, z: 0 };
  const end = j.edge.k * (e.n.x * j.edge.n.x + e.n.y * j.edge.n.y);
  const D = roofLayerOffsets(roofLayers(model, roof));
  const top = faceAt(j.main, j.main.core1);
  const below: HalfSpace = { n: { x: -top.n.x, y: -top.n.y, z: -top.n.z }, k: -top.k };
  return roofHoles(model, link.roofId).flatMap((hole) => {
    const v = hole.map((p) => e.n.x * p.x + e.n.y * p.y);
    const far = Math.max(...v);
    if (far < end + 1 || Math.min(...v) > end + 1) return [];
    const inHole = hole.map((a, i): HalfSpace => {
      const b = hole[(i + 1) % hole.length] as typeof a;
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const n = { x: -(b.y - a.y) / l, y: (b.x - a.x) / l, z: 0 };
      return { n, k: n.x * a.x + n.y * a.y };
    });
    const keep = [{ n: up, k: end }, below, ...inHole];
    return solidsOf((_, b) => ('edge' in b && b.edge === link.edge ? { n: up, k: far } : null))
      .filter((s) => (D[s.layer] ?? 0) < j.dormer.core1 - 1e-6)
      .flatMap((s) =>
        keep
          .reduce((ps, h) => ps.flatMap((p) => clipPrismExact(p, h)), [
            { bottom: s.bottom, top: s.top },
          ] as Pick<RoofSolid, 'bottom' | 'top'>[])
          .map((p) => ({ ...s, ...p })),
      );
  });
}
