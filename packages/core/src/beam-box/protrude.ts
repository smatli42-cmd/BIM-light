// Prvek krovu v cestě podhledu u kaslíku: krokev nebo kleština zasahuje do rovného podhledu protaženého ke kaslíku nebo do jeho
// dna. Program nic neřeže, jen napíše o kolik (navrh-rovny-podhled.md, Na co program upozorní).
import { beamSolid } from '../beam/geometry.ts';
import { allBeams } from '../beam/queries.ts';
import { beamLabel } from '../beam/tags.ts';
import type { Beam } from '../beam/types.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { boxOutlines } from './outline.ts';
import { ccwRing } from './ring.ts';
import type { BoxSolved } from './solve.ts';
import { spanRing } from './strips.ts';

export interface Protrusion {
  readonly beamId: Id;
  readonly label: string;
  /** Do dna kaslíku, nebo do rovného podhledu u něj. */
  readonly into: 'box' | 'ceiling';
  /** O kolik (mm). */
  readonly by: number;
}

/** Část plochy nad vypuklým obrysem (proti směru hodin). */
function within(face: readonly Vec3[], ring: readonly Vec2[]): Vec3[] {
  return ring.reduce<Vec3[]>(
    (pts, a, i) => {
      const b = ring[(i + 1) % ring.length] as Vec2;
      const side = (p: Vec3) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
      return pts.flatMap((p, k) => {
        const q = pts[(k + 1) % pts.length] as Vec3;
        const [d, e] = [side(p), side(q)];
        const t = d / (d - e);
        const cut = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t };
        return [...(d >= 0 ? [p] : []), ...(d * e < 0 ? [cut] : [])];
      });
    },
    [...face],
  );
}

/** Nejnižší a nejvyšší místo trámu nad obrysem; null = nad ním není. */
function heights(m: Model, b: Beam, ring: readonly Vec2[]): readonly [number, number] | null {
  const zs = beamSolid(m, b).faces.flatMap((f) => within(f, ring).map((p) => p.z));
  return zs.length ? [Math.min(...zs), Math.max(...zs)] : null;
}

/** Sloupek podhledem prochází, to není závada. */
const upright = (b: Beam) =>
  Math.abs(b.end.z - b.start.z) > 2 * Math.hypot(b.end.x - b.start.x, b.end.y - b.start.y);

/** Menší přesah je zaokrouhlení (mm). */
const LEAST = 1;

export function protrusions(m: Model, s: BoxSolved): Protrusion[] {
  const own = new Set(s.box.host.kind === 'beams' ? s.box.host.beamIds : []);
  const beams = allBeams(m).filter(
    (b) =>
      !own.has(b.id) && !upright(b) && b.variant.kind === 'main' && canJoinStatus(b.status, s.box.status),
  );
  const t = s.thickness;
  const places = [
    ...boxOutlines(s).map((r) => ({ ring: ccwRing(r), z: s.bottom, into: 'box' as const })),
    ...s.spans.flatMap((p) =>
      [p.left, p.right].flatMap((e) =>
        e.from === null || !e.face
          ? []
          : [{ ring: spanRing(s, p, e.from, e.x), z: e.top, into: 'ceiling' as const }],
      ),
    ),
  ];
  return beams.flatMap((b): Protrusion[] => {
    const found = places.flatMap(({ ring, z, into }) => {
      const h = heights(m, b, ring);
      if (!h || h[1] < z + LEAST) return [];
      return z + t - h[0] > LEAST ? [{ into, by: z + t - h[0] }] : [];
    });
    const worst = found.sort((x, y) => y.by - x.by)[0];
    return worst ? [{ beamId: b.id, label: beamLabel(m, b), ...worst }] : [];
  });
}
