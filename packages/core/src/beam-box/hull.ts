// Obal trámů kaslíku: společná osa prvního trámu, rozsah po délce a napříč a výška spodku i vršku. Souřadnice kaslíku:
// s po délce osy, x napříč doprava.
import { beamAxis, beamSolid } from '../beam/geometry.ts';
import type { Beam } from '../beam/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { BOX_PARALLEL, type BeamBox } from './types.ts';

export interface BoxFrame {
  readonly o: Vec2;
  /** Po délce a napříč doprava (jednotkové). */
  readonly t: Vec2;
  readonly r: Vec2;
}

export interface BoxHull {
  readonly frame: BoxFrame;
  readonly s0: number;
  readonly s1: number;
  readonly x0: number;
  readonly x1: number;
  /** Spodek a vršek trámů nad ±0,000; osa bez trámu je nemá. */
  readonly z0: number | null;
  readonly z1: number | null;
}

export const atBox = ({ o, t, r }: BoxFrame, s: number, x: number): Vec2 => ({
  x: o.x + t.x * s + r.x * x,
  y: o.y + t.y * s + r.y * x,
});
export const toBox = ({ o, t, r }: BoxFrame, p: Vec2): { s: number; x: number } => {
  const [dx, dy] = [p.x - o.x, p.y - o.y];
  return { s: dx * t.x + dy * t.y, x: dx * r.x + dy * r.y };
};

/** Směr od `a` k `b`; null = body jsou v půdorysu na sobě. */
export function frameOf(a: Vec2, b: Vec2): BoxFrame | null {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  if (l < 1) return null;
  const t = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  return { o: { x: a.x, y: a.y }, t, r: { x: t.y, y: -t.x } };
}

/** Trámy kaslíku, které v modelu jsou. */
export const boxBeams = (m: Model, b: BeamBox): Beam[] =>
  b.host.kind === 'beams'
    ? b.host.beamIds.flatMap((id) => {
        const e = m.elements[id];
        return e?.category === 'beam' ? [e] : [];
      })
    : [];

/** Proč trámy nejde obejít jedním kaslíkem; null = jde to. */
export function beamsProblem(m: Model, beams: readonly Beam[]): string | null {
  const dirs = beams.map((b) => {
    const { a, b: e } = beamAxis(m, b);
    const l = Math.hypot(e.x - a.x, e.y - a.y, e.z - a.z) || 1;
    return { x: (e.x - a.x) / l, y: (e.y - a.y) / l, z: (e.z - a.z) / l };
  });
  if (dirs.some((d) => Math.abs(d.z) > BOX_PARALLEL)) return 'Kaslík jde udělat jen na vodorovný trám';
  const [first] = dirs;
  if (first && dirs.some((d) => Math.abs(d.x * first.y - d.y * first.x) > BOX_PARALLEL))
    return 'Trámy jednoho kaslíku musí být rovnoběžné';
  return null;
}

export function boxHull(m: Model, box: BeamBox): BoxHull | null {
  if (box.host.kind === 'axis') {
    const { start, end, width } = box.host;
    const frame = frameOf(start, end);
    const s1 = Math.hypot(end.x - start.x, end.y - start.y);
    return frame && { frame, s0: 0, s1, x0: -width / 2, x1: width / 2, z0: null, z1: null };
  }
  const beams = boxBeams(m, box);
  const [first] = beams;
  if (!first) return null;
  const axis = beamAxis(m, first);
  const frame = frameOf(axis.a, axis.b);
  if (!frame) return null;
  const pts = beams.flatMap((b) => beamSolid(m, b).faces.flat()).map((p) => ({ ...toBox(frame, p), z: p.z }));
  if (!pts.length) return null;
  const range = (k: 's' | 'x' | 'z'): [number, number] => [
    Math.min(...pts.map((p) => p[k])),
    Math.max(...pts.map((p) => p[k])),
  ];
  const [[s0, s1], [x0, x1], [z0, z1]] = [range('s'), range('x'), range('z')];
  return { frame, s0, s1, x0, x1, z0, z1 };
}
