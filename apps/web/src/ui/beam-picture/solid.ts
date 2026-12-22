// Trám ve 3D pro Editor typů (docs/maketa-editor-typu-ostatni.md 2.4): kus 900 mm se skutečným průřezem.
import type { BeamType } from '@bim-light/core';
import { renderSolids } from '../field-picture/render-solids.ts';
import { edgesOf, extrude, mul, type P2, type P3, type Solid } from '../field-picture/solids.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { sectionRings } from './section.ts';

const LENGTH = 900;
const PLANE = { o: [0, 0, 0], u: [0, 1, 0], v: [0, 0, 1] } as const;
const at = (x: number, [y, z]: P2): P3 => [x, y, z];

const gap = (a: P2, b: P2): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Dutý hranol (jekl): vnitřní stěny, čelo ze čtyř lichoběžníků kolem díry a vnější stěny – odzadu dopředu. */
function hollow(outer: readonly P2[], hole: readonly P2[]): Solid {
  const walls = (ring: readonly P2[]) => extrude(PLANE, ring, [0, LENGTH], 'a').faces.filter((f) => !f.cap);
  const inside = walls(hole).map((f) => ({ ...f, n: mul(f.n, -1) }));
  const inner = (p: P2): P2 => hole.reduce((a, b) => (gap(b, p) < gap(a, p) ? b : a));
  const caps = [LENGTH, 0].flatMap((x) =>
    edgesOf(outer).map(([a, b]) => ({
      pts: [a, b, inner(b), inner(a)].map((p) => at(x, p)),
      n: [x ? 1 : -1, 0, 0] as P3,
      cap: true,
      lines: [[at(x, a), at(x, b)] as const, [at(x, inner(a)), at(x, inner(b))] as const],
    })),
  );
  return { faces: [...inside, ...caps, ...walls(outer)], g: 'a' };
}

export function solidPicture(t: BeamType, { w, h }: StageSize): string {
  const [outer, hole] = sectionRings(t);
  if (!outer) return '';
  const body = hole ? hollow(outer, hole) : extrude(PLANE, outer, [0, LENGTH], 'a');
  return renderSolids([body], {
    az: 28,
    el: 24,
    w,
    h,
    pad: [50, 60, 50, 60],
    // Díly dutého hranolu už jdou odzadu dopředu, dělit je na kusy není potřeba.
    ...(hole ? { ordered: true } : { step: 90 }),
    label: 'Trám ve 3D',
  });
}
