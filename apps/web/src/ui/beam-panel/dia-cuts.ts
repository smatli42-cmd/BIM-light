// Dlaždice voleb s obrázkem (maketa panelu trámů, část 3 a 5): osm zakončení konce, poloha pozednice na zdi,
// vršek sloupku a poloha trámu vůči rovině řezu.
import type { BeamEndCutKind, CrossPlace, WallPlateAlign } from '@bim-light/core';
import { diagram, dim, f1, line, poly, rad } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { beamShape, type CutLine } from './dia-side.ts';

const SLOPE = 30;
const [W, H, T] = [44, 34, 12];

/** Směr řezu pootočený o `deg` od kolmice k trámu ve sklonu `slope`. */
function tilted(slope: number, deg: number): P2 {
  const a = rad(slope);
  const n: P2 = [-Math.sin(a), -Math.cos(a)];
  const [c, s] = [Math.cos(rad(-deg)), Math.sin(rad(-deg))];
  return [n[0] * c - n[1] * s, n[0] * s + n[1] * c];
}

const VERTICAL: P2 = [0, -1];
const MITER = 45 - SLOPE / 2;
const CUT: Readonly<Record<BeamEndCutKind, CutLine>> = {
  square: null,
  vertical: VERTICAL,
  horizontal: [1, 0],
  angle: tilted(SLOPE, 28),
  element: VERTICAL,
  roof: VERTICAL,
  roofPlane: tilted(90, -50),
  miter: tilted(SLOPE, MITER),
};

/** Co je na dlaždici kromě trámu: druhý prvek, střecha, odkloněná rovina řezu. */
function around(kind: BeamEndCutKind, e: P2, n: P2, w: number): string {
  const rise = Math.tan(rad(SLOPE));
  if (kind === 'roof')
    return `<path class="rf" d="M${f1(e[0] - 34)} ${f1(e[1] + 34 * rise - 9)}L${f1(e[0] + 3)} ${f1(e[1] - 12)}v19"/>`;
  if (kind === 'roofPlane') return `<path class="rf" d="M6 ${f1(e[1] + 13)}L${w - 5} ${f1(e[1] - 12)}"/>`;
  if (kind === 'angle')
    return line('e', [e[0] - n[0] * 9, e[1] - n[1] * 9], [e[0] + n[0] * 11, e[1] + n[1] * 11]);
  return '';
}
function behind(kind: BeamEndCutKind, e: P2): string {
  if (kind === 'element')
    return `<rect class="k" x="${f1(e[0] + 0.5)}" y="${f1(e[1] - 9)}" width="9" height="15"/>`;
  if (kind !== 'miter') return '';
  const far: P2 = [e[0] + 30, e[1] + 30 * Math.tan(rad(SLOPE))];
  // Druhý trám stoupá ke stejnému konci zprava, řez má na opačnou stranu.
  return poly('k', beamShape(far, e, T, [null, tilted(180 - SLOPE, -MITER)], 'center').pts);
}

/** Piktogram zakončení konce trámu (Editor typů ho má širší). */
export function cutTile(kind: BeamEndCutKind, w = W, h = H): string {
  const upright = kind === 'roofPlane';
  const e: P2 = upright ? [w / 2, 13] : [w - 13, 10];
  const a = rad(upright ? 90 : SLOPE);
  const start: P2 = [e[0] - 60 * Math.cos(a), e[1] + 60 * Math.sin(a)];
  const s = beamShape(start, e, T, [null, CUT[kind]], 'center');
  return diagram(
    w,
    h,
    behind(kind, e) + poly('m', s.pts) + line('he2', s.pts[1], s.pts[2]) + around(kind, e, s.n, w),
  );
}

const [TW, TH] = [60, 44];

/** Pozednice na koruně zdi: k vnějšímu líci, na střed, k vnitřnímu líci (exteriér vlevo). */
export function plateTile(align: WallPlateAlign): string {
  const [x, w, y] = [14, 32, 24];
  const px = { outer: x, center: x + w / 2 - 6, inner: x + w - 12 }[align];
  const h = TH - y + 2;
  const hatch = Array.from({ length: Math.ceil((w + h) / 5) }, (_, i) => {
    const q = i * 5;
    const [x1, y1] = [x + Math.min(q, w), y + Math.max(0, q - w)];
    const [x2, y2] = [x + Math.max(0, q - h), y + Math.min(q, h)];
    return `M${x1} ${y1}L${x2} ${y2}`;
  }).join('');
  const lift = (px - x) * 0.56 - 8;
  const rafter: P2[] = [
    [2, y + 2 + lift],
    [TW - 2, y - 30 + lift],
    [TW - 2, y - 24 + lift],
    [2, y + 8 + lift],
  ];
  return diagram(
    TW,
    TH,
    `<rect class="kw" x="${x}" y="${y}" width="${w}" height="${h}"/><path class="glh" d="${hatch}"/>` +
      `<rect class="m" x="${px}" y="${y - 10}" width="12" height="10"/>${poly('k', rafter)}` +
      `<text class="lb mu" x="3" y="${TH - 3}" font-size="8.5">ext.</text>`,
  );
}

/** Vršek sloupku: k prvku (vaznici), nebo zadanou výškou. */
export function postTile(top: 'element' | 'height'): string {
  const floor = `<path class="gl" d="M4 ${TH - 5}H${TW - 4}"/>`;
  if (top === 'element')
    return diagram(
      TW,
      TH,
      `${floor}<rect class="k" x="8" y="5" width="${TW - 16}" height="8"/>` +
        `<rect class="m" x="${TW / 2 - 4}" y="13" width="8" height="${TH - 18}"/>`,
    );
  const x = TW / 2 + 8;
  return diagram(
    TW,
    TH,
    `${floor}<rect class="m" x="${TW / 2 - 12}" y="11" width="8" height="${TH - 16}"/>` +
      dim([x, TH - 5], [x, 11], '', {
        ext: [
          [
            [x - 12, 11],
            [x + 4, 11],
          ],
        ],
      }),
  );
}

/** Trám kolmo k řezu: na střed, před a za rovinou řezu (pohled shora). */
export function crossTile(place: CrossPlace): string {
  const y = { center: TH / 2 - 13, front: TH / 2, back: TH / 2 - 26 }[place];
  return diagram(
    TW,
    TH,
    `<rect class="m" x="${TW / 2 - 4}" y="${y}" width="8" height="26"/><path class="ax" d="M4 ${TH / 2}H${TW - 4}"/>` +
      `<path class="cutm" d="M6 ${TH / 2}v7M${TW - 6} ${TH / 2}v7"/>`,
  );
}
