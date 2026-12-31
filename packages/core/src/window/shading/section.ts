// Stínění v rovině řezu (návrh venkovních žaluzií, Kresba): výřez kastlíku ve vrstvách stěny a průřezy jeho dílů
// v souřadnicích výkresu (u, z). Jen geometrie; čáry dává section/shading-cut.ts podle stylu pohledu.
import type { Vec2 } from '../../geometry/index.ts';
import type { Opening } from '../../opening/types.ts';
import { lineIntervals, toFrame, type SectionFrame } from '../../section/frame.ts';
import type { Wall } from '../../wall/types.ts';
import { planPoint, planRing, type FillPlace } from '../place.ts';
import { crossesWall } from '../section-cut.ts';
import type { ShadingBox } from './box.ts';
import { blindParts, boxBoards, railDepth, type PartRect } from './parts.ts';

const quad = (u0: number, u1: number, z0: number, z1: number): Vec2[] => [
  { x: u0, y: z0 },
  { x: u1, y: z0 },
  { x: u1, y: z1 },
  { x: u0, y: z1 },
];

/** Úseky roviny řezu, které leží v pásu hloubek na šířce [x0, x1]. */
function spans(p: FillPlace, f: SectionFrame, xs: readonly [number, number], vs: readonly [number, number]) {
  const [[x0, x1], [v0, v1]] = [xs, vs];
  const ring = [
    { x: x0, y: v0 },
    { x: x1, y: v0 },
    { x: x1, y: v1 },
    { x: x0, y: v1 },
  ];
  return lineIntervals(f, [planRing(p, ring)]);
}

/** Obrys kastlíku v řezu – o něj se zmenší vrstvy stěny; bez kastlíku ve stěně nic. */
export const boxInSection = (p: FillPlace, b: ShadingBox, f: SectionFrame): Vec2[][] =>
  spans(p, f, b.length, b.depth).map(([u0, u1]) => quad(u0, u1, p.bottom + b.bottom, p.bottom + b.top));

/** Izolace jiného materiálu za kastlíkem až k nosné stěně (nastavení stínění); jinak zůstane vrstva stěny. */
export function rearInSection(p: FillPlace, b: ShadingBox, f: SectionFrame) {
  const materialId = b.values.materialId;
  if (!materialId || !b.cuts || b.rear < 1e-3) return [];
  return spans(p, f, b.length, [b.depth[1], b.core]).map(([u0, u1]) => ({
    r: quad(u0, u1, p.bottom + b.bottom, p.bottom + b.top),
    materialId,
  }));
}

export type ShadingRole = 'box' | 'blind' | 'rail';

export interface ShadingShape {
  readonly role: ShadingRole;
  readonly points: readonly Vec2[];
  readonly closed: boolean;
}

export interface ShadingSection {
  readonly shapes: readonly ShadingShape[];
  /** Plocha kastlíku: zakryje hrany za ním. */
  readonly cover: readonly (readonly Vec2[])[];
}

/** Průřezy kolmým nebo šikmým řezem: hloubka v → u výkresu na úseku, kde rovina kastlíkem prochází. */
function shapesAcross(p: FillPlace, b: ShadingBox, f: SectionFrame, [ua, ub]: readonly [number, number]) {
  const [v0, v1] = b.depth;
  const mid = (b.length[0] + b.length[1]) / 2;
  const forward = toFrame(f, planPoint(p, mid, v1)).u > toFrame(f, planPoint(p, mid, v0)).u;
  const [from, to] = forward ? [ua, ub] : [ub, ua];
  const u = (v: number) => from + ((v - v0) / (v1 - v0)) * (to - from);
  const at = (v: number, z: number): Vec2 => ({ x: u(v), y: p.bottom + z });
  const rect = (role: ShadingRole, r: PartRect): ShadingShape => ({
    role,
    closed: true,
    points: [at(r.v0, r.z0), at(r.v1, r.z0), at(r.v1, r.z1), at(r.v0, r.z1)],
  });
  const out = boxBoards(b).map((r) => rect('box', r));
  const blind = blindParts(b);
  const [r0, r1] = railDepth(b);
  // Lišta stojí za rovinou řezu na ostění; stažená žaluzie ji zakryje.
  const under = Math.min(b.bottom, blind.bottom);
  if (under > 0) out.push(rect('rail', { v0: r0, v1: r1, z0: 0, z1: under }));
  out.push(
    ...[blind.head, blind.bundle, blind.bar].filter((r) => r.z1 - r.z0 > 0.5).map((r) => rect('blind', r)),
  );
  if (blind.curtain)
    out.push({
      role: 'blind',
      closed: false,
      points: [at(b.axis, blind.curtain.z1), at(b.axis, blind.curtain.z0)],
    });
  const { roll } = blind;
  if (roll)
    out.push({
      role: 'blind',
      closed: true,
      points: Array.from({ length: 24 }, (_, i) => {
        const a = (i * Math.PI) / 12;
        return at(roll.v + roll.r * Math.cos(a), roll.z + roll.r * Math.sin(a));
      }),
    });
  const [dv, dz] = [(Math.cos(blind.tilt) * blind.slat) / 2, (Math.sin(blind.tilt) * blind.slat) / 2];
  for (const z of blind.slats)
    out.push({
      role: 'blind',
      closed: false,
      // Lamela klopí vnější hranu dolů (stíní proti slunci).
      points: [at(b.axis - dv, z - dz), at(b.axis + dv, z + dz)],
    });
  return out;
}

/** Stínění okna proříznuté rovinou `f`; podél stěny jen obrys kastlíku. Null = rovina kastlík neprotíná. */
export function shadingSection(
  p: FillPlace,
  b: ShadingBox,
  wall: Wall,
  o: Opening,
  f: SectionFrame,
): ShadingSection | null {
  const drawn = b.cuts || b.mount === 'exposed';
  const cover = drawn ? boxInSection(p, b, f) : [];
  if (!cover.length) return null;
  if (!crossesWall(wall, o, f))
    return { cover, shapes: cover.map((points) => ({ role: 'box', points, closed: true })) };
  const shapes = spans(p, f, b.length, b.depth).flatMap((s) => shapesAcross(p, b, f, s));
  return { cover, shapes };
}
