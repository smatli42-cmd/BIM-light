// Která strana kaslíku je která: plochy čela a dna pro zvýraznění a pořadí stran, jak je vidí pozorovatel řezu. V datech
// jsou strany podle osy trámu (types.ts), na výkrese řezu může být „vpravo“ vlevo.
import { dot } from '../geometry/index.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { ElementFace } from '../surface-pattern/faces.ts';
import { atBox, type BoxFrame } from './hull.ts';
import { boxSteps, OUT } from './reach.ts';
import type { BoxSolved } from './solve.ts';

export type BoxSideKey = 'left' | 'right' | 'bottom';
/** Obdélník v prostoru: počátek, osy a obrys jako u ploch prvků. */
export type BoxPlate = Pick<ElementFace, 'origin' | 'eu' | 'ev' | 'n' | 'region'>;

/** Řez jde kaslíkem aspoň napůl napříč (kosinus úhlu); podél osy strany vlevo a vpravo vidět nejsou. */
const ACROSS = 0.5;

/**
 * Leží na výkrese řezu strana vlevo podle osy opravdu vlevo? Null = řez jde podél kaslíku, na výkrese strany vedle
 * sebe nejsou.
 */
export function sidesInSection(b: { readonly hull: { readonly frame: BoxFrame } }, f: SectionFrame) {
  const k = dot(b.hull.frame.r, f.right);
  return Math.abs(k) < ACROSS ? null : k > 0;
}

/** Příčná čela jedné strany v místech, kde se kaslík rozšíří. */
const stepPlates = (b: BoxSolved, side: BoxSideKey): BoxPlate[] =>
  boxSteps(b).flatMap(({ side: k, s, way, narrow, wide }) => {
    if (k !== side || !narrow.face) return [];
    const { t, r } = b.hull.frame;
    const out = OUT[k];
    const [w, h] = [Math.abs(wide.x - narrow.x), Math.max(0, narrow.top - b.bottom)];
    return [
      {
        ...{ origin: { ...atBox(b.hull.frame, s, narrow.x), z: b.bottom }, ev: { x: 0, y: 0, z: 1 } },
        ...{ eu: { x: r.x * out, y: r.y * out, z: 0 }, n: { x: -t.x * way, y: -t.y * way, z: 0 } },
        region: [{ outer: rect(w, h), holes: [] }],
      },
    ];
  });

const rect = (w: number, h: number) => [
  { x: 0, y: 0 },
  { x: w, y: 0 },
  { x: w, y: h },
  { x: 0, y: h },
];

/** Plochy jedné strany po úsecích: čelo od dna k podhledu, nebo dno. */
export function boxSidePlates(b: BoxSolved, side: BoxSideKey): BoxPlate[] {
  const { t, r } = b.hull.frame;
  const along = b.spans.map((p) => {
    const plate = (w: number, h: number) => [{ outer: rect(w, h), holes: [] }];
    const eu = { x: t.x, y: t.y, z: 0 };
    const length = p.s1 - p.s0;
    if (side === 'bottom')
      return {
        ...{ origin: { ...atBox(b.hull.frame, p.s0, p.left.x), z: b.bottom }, eu, n: { x: 0, y: 0, z: -1 } },
        ...{ ev: { x: r.x, y: r.y, z: 0 }, region: plate(length, p.right.x - p.left.x) },
      };
    const { x, top } = p[side];
    const out = side === 'right' ? 1 : -1;
    return {
      ...{ origin: { ...atBox(b.hull.frame, p.s0, x), z: b.bottom }, eu, ev: { x: 0, y: 0, z: 1 } },
      ...{ n: { x: r.x * out, y: r.y * out, z: 0 }, region: plate(length, Math.max(0, top - b.bottom)) },
    };
  });
  return [...along, ...stepPlates(b, side)];
}
