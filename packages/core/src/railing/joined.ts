// Dílky madla po oblouku pro pohled v řezu (fronta R2812-3): každý dílek je uříznutý kolmo k ose, takže na vnější
// straně oblouku je mezi sousedními dílky klínová mezera. Pro pohled se dílky na styku prodlouží právě tak, aby
// se vnější hrany setkaly; tělesa pro výkaz, 3D a IFC se nemění.
import { add3, cross3, dot3, len3, mul3, norm3, sub3 } from '../beam/vec3.ts';
import type { Vec3 } from '../covering/frame.ts';
import { SMOOTH_DEG } from '../stair/solid-edges.ts';
import type { RailBar, RailingParts } from './parts.ts';

const place = (b: RailBar, p: Vec3) =>
  [b.kind, b.materialId, b.w, b.d, ...[p.x, p.y, p.z].map((v) => Math.round(v * 10))].join('|');

/** Prodloužení dílku na styku se sousedem; ostrý roh (nad mezí lomu) zůstane, jak je. */
function reach(b: RailBar, axis: Vec3, others: readonly { bar: RailBar; axis: Vec3 }[]): number {
  const bends = others.flatMap((o) => {
    if (o.bar === b) return [];
    const c = Math.abs(dot3(axis, o.axis));
    const angle = Math.atan2(len3(cross3(axis, o.axis)), c);
    return angle < (SMOOTH_DEG * Math.PI) / 180 ? [angle] : [];
  });
  return bends.length ? (Math.max(b.w, b.d) / 2) * Math.tan(Math.max(...bends) / 2) : 0;
}

/** Díly zábradlí s navazujícími dílky madel a výplně bez mezer na vnější straně oblouku. */
export function joinedParts(parts: RailingParts): RailingParts {
  const at = new Map<string, { bar: RailBar; axis: Vec3 }[]>();
  const all = parts.bars.map((bar) => ({ bar, axis: norm3(sub3(bar.b, bar.a)) }));
  for (const x of all)
    for (const p of [x.bar.a, x.bar.b]) at.set(place(x.bar, p), [...(at.get(place(x.bar, p)) ?? []), x]);
  const bars = all.map(({ bar, axis }) => {
    const [a, b] = [bar.a, bar.b].map((p) => reach(bar, axis, at.get(place(bar, p)) ?? [])) as [
      number,
      number,
    ];
    return a || b ? { ...bar, a: add3(bar.a, mul3(axis, -a)), b: add3(bar.b, mul3(axis, b)) } : bar;
  });
  return { ...parts, bars };
}
