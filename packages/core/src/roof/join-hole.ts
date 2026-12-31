// Střecha vikýře v otvoru hlavní střechy (nálezy ze skutečného projektu 30. 12. 2026): spodní vrstvy vikýře končí ve
// zlomu tam, kde jeho nosná vrstva dosedne na nosnou vrstvu hlavní střechy (join.ts). Když otvor v hlavní střeše sahá
// výš (ručně upravený odpojený vikýř), hlavní střecha tam není a vikýř pokračuje celou skladbou až k hraně otvoru.
import type { Model } from '../model/types.ts';
import { clipPrismExact } from '../slab-roof/clip.ts';
import type { HalfSpace } from '../slab-roof/joint.ts';
import type { EdgeLine } from './edge-lines.ts';
import { roofHoles } from './holes.ts';
import { faceAt, roofJoinPair } from './join.ts';
import { roofLayerOffsets, roofLayers } from './queries.ts';
import type { BoundOverride, RoofSolid } from './solids.ts';
import type { Roof } from './types.ts';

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
