// Vzorový vikýř ve 3D pro Editor typů: hranoly dílů podle geometrie vikýře (dormer/geometry.ts), bez vrstev.
import type { Vec3 } from '../covering/frame.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { cheekShape, DORMER_SAMPLE, dormerUnder, mainTop, type DormerSample } from './dormer.ts';

/** Svislá tloušťka skladby střechy (mm). */
export function roofRise(m: Model, typeId: Id, tan: number): number {
  const layers = m.compositions[m.roofTypes[typeId]?.compositionId ?? '']?.layers ?? [];
  return layers.reduce((x, l) => x + l.thickness, 0) * Math.sqrt(1 + tan * tan);
}

export type DormerPiece = 'front' | 'side' | 'roof' | 'main' | 'glass';
export interface DormerSolid {
  readonly piece: DormerPiece;
  /** Stěny tělesa: [s podél okapu, v do střechy, z výška], normála ven. */
  readonly faces: readonly (readonly Vec3[])[];
}

/** Hranol z profilu (v, z) vytaženého podél okapu od s0 do s1. */
function along(piece: DormerPiece, profile: readonly Vec2[], s0: number, s1: number): DormerSolid {
  const area = profile.reduce((a, p, i) => {
    const q = profile[(i + 1) % profile.length] ?? p;
    return a + p.x * q.y - q.x * p.y;
  }, 0);
  const ring = area < 0 ? [...profile].reverse() : profile;
  const at = (p: Vec2, s: number): Vec3 => ({ x: s, y: p.x, z: p.y });
  const sides = ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length] ?? p;
    return [at(p, s0), at(q, s0), at(q, s1), at(p, s1)];
  });
  const cap = (s: number) => ring.map((p) => at(p, s));
  return { piece, faces: [cap(s1), cap(s0).reverse(), ...sides] };
}

const slab = (v0: number, v1: number, z: (v: number) => number, h: number): Vec2[] => [
  vec(v0, z(v0)),
  vec(v1, z(v1)),
  vec(v1, z(v1) + h),
  vec(v0, z(v0) + h),
];

/** Čelo rozdělené kolem okna: pod oknem, nad oknem a po stranách. */
function frontSolids(s: DormerSample): DormerSolid[] {
  const { g } = s;
  const [v0, v1] = [g.vf, g.vf + g.tw];
  const box = (piece: DormerPiece, a: number, b: number, z0: number, z1: number, v = [v0, v1] as const) =>
    along(piece, [vec(v[0], z0), vec(v[1], z0), vec(v[1], z1), vec(v[0], z1)], a, b);
  const w = s.window?.opening;
  if (!w) return [box('front', g.s0, g.s1, g.zf, g.refZ)];
  // Čelo běží podél okapu; okno je v něm uprostřed.
  const middle = (g.s0 + g.s1) / 2;
  const [a, b] = [middle - w.width / 2, middle + w.width / 2];
  const low = g.zf + w.sill;
  const top = Math.min(low + w.height, g.refZ);
  return [
    box('front', g.s0, g.s1, g.zf, low),
    box('front', g.s0, a, low, top),
    box('front', b, g.s1, low, top),
    ...(top < g.refZ ? [box('front', g.s0, g.s1, top, g.refZ)] : []),
    ...[a, middle].map((x) =>
      box('glass', x + 40, x + w.width / 2 - 40, low + 40, top - 40, [v0 + 60, v0 + 80]),
    ),
  ];
}

/** Díly vikýře a hlavní střecha jako hranoly (bez vrstev) pro 3D náhled. */
export function dormerTypeSolids(s: DormerSample): DormerSolid[] {
  const { g, model, main, dormer } = s;
  const { overhangFront, overhangSide } = dormer.settings;
  const h = roofRise(model, main.typeId, g.tanMain);
  const own = roofRise(model, g.spec.roofTypeId, g.tanDormer);
  const cheek = cheekShape(s, g.vf + g.tw);
  const under = (v: number) => mainTop(g, v) - h;
  const top = Math.min(g.vRidge, g.vHole + 700);
  return [
    along('main', slab(-DORMER_SAMPLE.overhang, top, under, h), g.s0 - 1300, g.s1 + 1300),
    along('side', cheek, g.s0, g.s0 + g.tc),
    along('side', cheek, g.s1 - g.tc, g.s1),
    ...frontSolids(s),
    along(
      'roof',
      [
        vec(g.vf - overhangFront, dormerUnder(g, g.vf - overhangFront)),
        vec(cheek[1]?.x ?? g.vCheek, dormerUnder(g, cheek[1]?.x ?? g.vCheek)),
        vec(g.vHole, dormerUnder(g, g.vHole) + own),
        vec(g.vf - overhangFront, dormerUnder(g, g.vf - overhangFront) + own),
      ],
      g.s0 - overhangSide,
      g.s1 + overhangSide,
    ),
  ];
}
