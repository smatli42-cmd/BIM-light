// Značka skla a zrcadla v pohledu a řezu skříně (E4b, E4c): obrys skleněné plochy k pozorovateli a šikmé
// čárky v horním pravém rohu (zvyklost výkresů nábytku, jako sklo u oken). Pero a čára z položek kresby
// `cabinet.viewGlass` a `cabinet.viewMirror` (funkce grafiky).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { RoofFace } from '../wall-roof/underside.ts';
import { clipBoxByRoof } from './clip.ts';
import { boardBox, boxOutline, cabinetFrame, toPlan, type CabinetFrame, type LocalBox } from './frame.ts';
import { isFront } from './roles.ts';
import { convexHull, zRangeAt } from './sheet-hull.ts';
import { cabinetCut } from './solids.ts';
import { frontStyleOf } from './front-style.ts';
import { frontPieces } from './front-style-pieces.ts';
import type { Cabinet } from './types.ts';

type Kind = 'glass' | 'mirror';

/** Svislé skleněné plochy skříně (sklo dvířek, dílce role sklo a zrcadlo na výšku). */
function panes(model: Model, c: Cabinet): { kind: Kind; id: string; box: LocalBox; front: boolean }[] {
  return c.boards.flatMap((b) => {
    const s = frontStyleOf(model, c, b);
    if (s)
      return frontPieces(b, s).flatMap((p) =>
        p.part === 'glass' ? [{ kind: 'glass' as const, id: b.id, box: p.box, front: true }] : [],
      );
    if ((b.role === 'glass' || b.role === 'mirror') && b.orientation !== 'flat')
      return [{ kind: b.role, id: b.id, box: boardBox(b), front: isFront(b) }];
    return [];
  });
}

/** Obrys plochy seříznuté šikminou; null = šikmina z ní nic neubrala, prázdný = je celá nad ní. */
function underSlope(cf: CabinetFrame, k: LocalBox, roof: readonly RoofFace[], u: (p: Vec3) => number) {
  const z0 = cf.z0 + k.z;
  const r = clipBoxByRoof(boxOutline(cf, k), z0, z0 + k.dz, roof);
  if (!r.cut) return null;
  return convexHull(r.pieces.flat(2).map((p) => ({ x: u(p), y: p.z })));
}

/** Šikmé čárky v pravém horním rohu plochy `ring` (pod šikminou o tolik níž, aby z ní nevyčnívaly). */
function ticks(ring: readonly Vec2[], n: number): Vec2[][] {
  const [us, zs] = [ring.map((p) => p.x), ring.map((p) => p.y)];
  const [u0, u1, z0] = [Math.min(...us), Math.max(...us), Math.min(...zs)];
  const topAt = (u: number) => zRangeAt(ring, u)?.[1] ?? z0;
  const w = Math.min(u1 - u0, Math.max(...zs) - z0);
  const z1 = Math.min(topAt(u1 - w * 0.1), topAt(u1 - w * 0.6));
  const s = Math.min(u1 - u0, z1 - z0);
  const len = Math.min(120, s * 0.25);
  const step = len * 0.35;
  return Array.from({ length: n }, (_, i) => {
    const cu = u1 - s * 0.18 - i * step;
    const cz = z1 - s * 0.18;
    return [
      { x: cu - len / 2, y: cz - len / 2 },
      { x: cu + len / 2, y: cz + len / 2 },
    ];
  });
}

/** Značky skla a zrcadla jedné skříně (jen plochy k pozorovateli v hloubce pohledu). */
export function glassMarks(
  model: Model,
  c: Cabinet,
  f: SectionFrame,
  strokes: Readonly<Record<Kind, Stroke | undefined>>,
  at: (f: SectionFrame, p: Vec2) => { u: number; d: number },
): Primitive[] {
  const cf = cabinetFrame(model, c);
  const cut = cabinetCut(model, c);
  return panes(model, c).flatMap(({ kind, id, box: k, front: isFace }) => {
    const stroke = strokes[kind];
    if (!stroke) return [];
    const front = at(f, toPlan(cf, k.x + k.dx / 2, k.y)).d;
    const back = at(f, toPlan(cf, k.x + k.dx / 2, k.y + k.dy)).d;
    if (back - front < k.dy / 2 || front < -0.5 || front > f.depth) return [];
    const ua = at(f, toPlan(cf, k.x, k.y)).u;
    const ub = at(f, toPlan(cf, k.x + k.dx, k.y)).u;
    const [u0, u1] = [Math.min(ua, ub), Math.max(ua, ub)];
    const [z0, z1] = [cf.z0 + k.z, cf.z0 + k.z + k.dz];
    const role = `${kind === 'glass' ? 'sklo' : 'zrcadlo'} ${id}`;
    const src = { elementId: c.id, role };
    const under = underSlope(cf, k, isFace ? cut.faces : cut.bodyFaces, (p) => at(f, p).u);
    if (under && under.length < 3) return [];
    const ring = under ?? [
      { x: u0, y: z0 },
      { x: u1, y: z0 },
      { x: u1, y: z1 },
      { x: u0, y: z1 },
    ];
    return [
      { kind: 'line' as const, points: ring, closed: true, stroke, source: src },
      ...ticks(ring, kind === 'glass' ? 3 : 2).map((points) => ({
        kind: 'line' as const,
        points,
        closed: false,
        stroke,
        source: src,
      })),
    ];
  });
}
