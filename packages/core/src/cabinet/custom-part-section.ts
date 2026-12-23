// Vlastní díly nábytku v řezu, pohledu a půdorysu (STAV-tvary-3d D 6): těleso šablony (víc hranolů nebo síť) se
// kreslí jedním obrysem bez švů, v řezu jednou plochou. Půdorys = čáry šablony (plan.ts) perem
// dílců nábytku, díl celý pod deskou nebo policí perem zakrytých dílců.
import { unionAll } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { itemToPlan } from '../item/frame.ts';
import { placedMesh } from '../item/mesh-place.ts';
import type { Model } from '../model/types.ts';
import { convexCut, convexProjection } from '../section/convex-solids.ts';
import type { CutPiece } from '../section/cut.ts';
import type { SectionFrame } from '../section/frame.ts';
import { meshCutAt, meshProjection, type MarkedProjection } from '../section/mesh-section.ts';
import type { Projected } from '../section/projection.ts';
import type { SectionRange } from '../section/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { PlacedPart } from './custom-part.ts';
import { cabinetCustomParts } from './custom-parts.ts';
import { boardBox } from './frame.ts';
import type { CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';
import { upholsteryPlan } from './upholstery-section.ts';

/** Klíč tělesa šablony bez pořadí kusu (`base:1:0#2` → `base:1:0`). */
export const partBodyKey = (key: string): string => key.split('#')[0] as string;

const meshOf = (x: CabinetSolid) => (x.mesh ? [placedMesh(x.mesh.local, x.mesh.place)] : []);

/** Řez dílců: kusy jednoho materiálu; sítě se řežou přesně. */
export function solidsCut(
  id: string,
  xs: readonly CabinetSolid[],
  f: SectionFrame,
  range: SectionRange | null,
): CutPiece[] {
  const meshes = xs.flatMap(meshOf);
  const convex = xs.filter((x) => !x.mesh);
  return convexCut(
    id,
    xs[0]?.materialId ?? '',
    convex,
    f,
    range,
    meshes.length ? (p) => meshCutAt(meshes, f, p) : undefined,
  );
}

/** Pohledové plochy skupiny: kusy sjednocené do jedné plochy s dírou, síť se svými hranami. */
export function solidsProjection(
  id: string,
  xs: readonly CabinetSolid[],
  f: SectionFrame,
  range: SectionRange | null,
): Projected[] {
  const meshes = xs.flatMap(meshOf).flatMap((m) => meshProjection(id, m, f, range));
  if (meshes.length) return meshes;
  const ps = convexProjection(id, xs, f, range);
  const [first, ...rest] = ps;
  if (!first || !rest.length || f.parts.length > 1) return ps;
  const shapes = rest.reduce((a, p) => unionAll(a, p.shapes), first.shapes);
  return [{ ...first, depth: Math.min(...ps.map((p) => p.depth)), shapes }];
}

/** Plochy jednoho pole čalounění v hrubé podrobnosti: jeden obrys bez švů a hran dílů. */
export function joinedProjection(ps: readonly MarkedProjection[], f: SectionFrame): Projected[] {
  const plain = ps.map(({ marks: _seams, ...p }): Projected => p);
  const [first, ...rest] = plain;
  if (!first || !rest.length || f.parts.length > 1) return plain;
  const shapes = rest.reduce((a, p) => unionAll(a, p.shapes), first.shapes);
  return [{ ...first, depth: Math.min(...plain.map((p) => p.depth)), shapes }];
}

/** Leží díl celý pod některým dílcem (deska stolu, police, strop skříně)? */
const underBoard = (c: Cabinet, { box: k }: PlacedPart): boolean =>
  c.boards.map(boardBox).some((b) => {
    const e = 0.5;
    const inside = b.x <= k.x + e && b.x + b.dx >= k.x + k.dx - e;
    return inside && b.y <= k.y + e && b.y + b.dy >= k.y + k.dy - e && b.z >= k.z + k.dz - e;
  });

export function drawCustomPartsPlan(m: Model, c: Cabinet, gx: ElementGraphics): Primitive[] {
  // Střední podrobnost kreslí kus obrysem: díl pod deskou v něm není (jako nohy z profilu), vyčnívající ano.
  const seen = (gx.item('cabinet.boards') ?? gx.item('cabinet.outline'))?.stroke;
  const hidden = gx.item('cabinet.hidden')?.stroke;
  if (!seen && !hidden) return [];
  return cabinetCustomParts(m, c).flatMap((p) => {
    const covered = underBoard(c, p);
    if (p.mount === 'upholstery') {
      const line = covered ? hidden : seen;
      const seams = covered ? undefined : gx.item('cabinet.upholsterySeams')?.stroke;
      return line ? upholsteryPlan(c.id, p, { line, ...(seams && { seams }) }) : [];
    }
    // Zakrytý díl jen viditelnými hranami, ať se pod deskou čáry nevrší.
    return p.shape.plan.medium.flatMap((l): Primitive[] => {
      // Půdorys vlastní šablony jsou jen lomené čáry (item-template/plan.ts).
      if (l.kind === 'fill' || l.kind === 'arc') return [];
      const stroke = covered || l.role === 'hidden' ? hidden : seen;
      if (!stroke) return [];
      return [
        {
          kind: 'line',
          points: l.points.map((q) => itemToPlan(p.frame, q.x, q.y)),
          closed: l.closed,
          stroke,
          source: { elementId: c.id, role: `vlastní díl ${p.id}` },
        },
      ];
    });
  });
}
