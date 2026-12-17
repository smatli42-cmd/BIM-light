// Značka skla a zrcadla v pohledu a řezu skříně (E4b, E4c): obrys skleněné plochy k pozorovateli a šikmé
// čárky v horním pravém rohu (zvyklost výkresů nábytku, jako sklo u oken). Pero a čára z položek kresby
// `cabinet.viewGlass` a `cabinet.viewMirror` (funkce grafiky).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { SectionFrame } from '../section/frame.ts';
import { boardBox, cabinetFrame, toPlan, type LocalBox } from './frame.ts';
import { frontStyleOf } from './front-style.ts';
import { frontPieces } from './front-style-pieces.ts';
import type { Cabinet } from './types.ts';

type Kind = 'glass' | 'mirror';

/** Svislé skleněné plochy skříně (sklo dvířek, dílce role sklo a zrcadlo na výšku). */
function panes(model: Model, c: Cabinet): { kind: Kind; id: string; box: LocalBox }[] {
  return c.boards.flatMap((b) => {
    const s = frontStyleOf(model, c, b);
    if (s)
      return frontPieces(b, s).flatMap((p) =>
        p.part === 'glass' ? [{ kind: 'glass' as const, id: b.id, box: p.box }] : [],
      );
    if ((b.role === 'glass' || b.role === 'mirror') && b.orientation !== 'flat')
      return [{ kind: b.role, id: b.id, box: boardBox(b) }];
    return [];
  });
}

/** Šikmé čárky v pravém horním rohu obdélníku (u0, z0) – (u1, z1). */
function ticks(u0: number, u1: number, z0: number, z1: number, n: number): Vec2[][] {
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
  return panes(model, c).flatMap(({ kind, id, box: k }) => {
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
    const ring = [
      { x: u0, y: z0 },
      { x: u1, y: z0 },
      { x: u1, y: z1 },
      { x: u0, y: z1 },
    ];
    return [
      { kind: 'line' as const, points: ring, closed: true, stroke, source: src },
      ...ticks(u0, u1, z0, z1, kind === 'glass' ? 3 : 2).map((points) => ({
        kind: 'line' as const,
        points,
        closed: false,
        stroke,
        source: src,
      })),
    ];
  });
}
