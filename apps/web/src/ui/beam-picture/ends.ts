// Výchozí zakončení trámu z boku (docs/maketa-editor-typu-ostatni.md 2.4): oba konce vzorového trámu ve sklonu,
// střed zkrácený vlnovkou. Směry řezů kolmo, svisle, vodorovně a pod úhlem počítá jádro (stejně jako u nakresleného
// trámu), vztah k prvku, ke střeše a pokos ukazuje vzorové okolí.
import {
  BEAM_END_CUT_NAMES,
  isSteelProfile,
  type Beam,
  type BeamEndCut,
  type BeamType,
  type BeamTypeCut,
  type Model,
} from '@bim-light/core';
import { cutLine } from '../beam-panel/beam-view.ts';
import { beamShape, type CutLine } from '../beam-panel/dia-side.ts';
import { dec1, f1, path, poly, rad } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { note, wave } from '../layer-picture/notes.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture } from '../window-picture/base.ts';
import { esc } from '../kit/svg-html.ts';

/** Sklon vzorového trámu (°); typ sklon nezná. */
const SLOPE = 32;
const [C, S] = [Math.cos(rad(SLOPE)), Math.sin(rad(SLOPE))];
/** Rovina střechy klesá na druhou stranu. */
const ROOF: P2 = [Math.cos(rad(35)), Math.sin(rad(35))];
const SQUARE: BeamTypeCut = { kind: 'square' };

type End = 'start' | 'end';

/** Směr řezu na obrázku. */
function direction(m: Model, t: BeamType, cut: BeamTypeCut, end: End): CutLine {
  if (cut.kind === 'roofPlane') return ROOF;
  if (cut.kind === 'element' || cut.kind === 'roof' || cut.kind === 'miter') return [0, -1];
  const own = { [`${end}Cut`]: cut as BeamEndCut };
  const sample = {
    ...{ id: 'vzor', category: 'beam', role: 'beam', typeId: t.id, rotation: 0 },
    ...{
      start: { x: 0, y: 0, z: 0 },
      end: { x: 3000 * C, y: 0, z: 3000 * S },
      vAlign: 'top',
      hAlign: 'center',
    },
    ...own,
  } as unknown as Beam;
  return cutLine(m, sample, end);
}

/** Čím se konec na obrázku řídí: sousední prvek, střecha, její rovina, druhý trám. */
function around(kind: BeamTypeCut['kind'], end: End, top: P2, low: P2, H: number): string {
  const right = end === 'end';
  if (kind === 'roof') {
    const y = top[1] - 11;
    const far = 150;
    const from: P2 = right ? [top[0] - far * C, y + far * S] : [top[0] + far * C, y - far * S];
    return `<path class="rfx" d="${path([from, [top[0], y], [top[0], Math.max(top[1], low[1]) + 10]])}"/>`;
  }
  if (kind === 'roofPlane') {
    const [a, b] = [-60, H + 70];
    const at = (k: number): P2 => [top[0] + ROOF[0] * k, top[1] + ROOF[1] * k];
    return `<path class="rfx" d="${path([at(a), at(b)])}"/>`;
  }
  if (kind === 'miter') {
    const l = 74;
    const sg = right ? 1 : -1;
    const slope = right ? S : -S;
    return poly('env', [
      top,
      [top[0] + sg * l, top[1] + (slope * l * sg) / C],
      [low[0] + sg * l, low[1] + (slope * l * sg) / C],
      low,
    ]);
  }
  const post = kind === 'element' || (right && (kind === 'vertical' || kind === 'square'));
  if (!post) return '';
  const x = right ? Math.max(top[0], low[0]) : Math.min(top[0], low[0]) - 34;
  const [y0, y1] = [Math.min(top[1], low[1]) - 30, Math.max(top[1], low[1]) + 60];
  return poly('env', [
    [x, y0],
    [x + 34, y0],
    [x + 34, y1],
    [x, y1],
  ]);
}

/** Podélné čáry: vlákna dřeva, u oceli hrany pásnic. */
function grain(t: BeamType): readonly number[] {
  const p = t.profile;
  if (!isSteelProfile(p)) return [0.22, 0.45, 0.7];
  const flange = 'tf' in p ? p.tf : 't' in p ? p.t : 0;
  const q = Math.min(0.3, flange / t.height);
  return p.kind === 'l' ? [1 - q] : [q, 1 - q];
}

const mix = (a: P2, b: P2, q: number): P2 => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];

/** Zkrácený střed: pruh papíru mezi dvěma vlnovkami. */
function gap(m: P2, u: P2, down: P2, H: number): string {
  const at = (k: number, d: number): P2 => [m[0] + u[0] * k + down[0] * d, m[1] + u[1] * k + down[1] * d];
  const strip = [at(-7, -8), at(-7, H + 8), at(7, H + 8), at(7, -8)];
  return `<path class="pap" d="${path(strip)}Z"/>${wave(at(-7, -8), at(-7, H + 8))}${wave(at(7, -8), at(7, H + 8))}`;
}

const nameOf = (c: BeamTypeCut): string =>
  c.kind === 'angle' ? `pod úhlem ${dec1(c.angle ?? 0)}°` : BEAM_END_CUT_NAMES[c.kind];

function label(k: string, title: string, cut: BeamTypeCut, [x, y]: P2, anchor: 'start' | 'end'): string {
  const row = (cls: string, dy: number, t: string) =>
    `<text${cls} x="${f1(x)}" y="${f1(y + dy)}" text-anchor="${anchor}">${esc(t)}</text>`;
  return `<g data-d="${k}" class="fgt" font-size="12">${row('', 0, title)}${row(' class="n"', 15, nameOf(cut))}</g>`;
}

/** Oba konce z boku. */
export function endsPicture(m: Model, t: BeamType, { w, h }: StageSize): string {
  const [ca, cb] = [t.startCut ?? SQUARE, t.endCut ?? SQUARE];
  const H = Math.max(34, Math.min(h * 0.24, t.height * (w > 800 ? 0.62 : 0.42)));
  const u: P2 = [C, -S];
  const down: P2 = [S, C];
  const [da, db] = [direction(m, t, ca, 'start'), direction(m, t, cb, 'end')];
  const tip = beamShape([0, 0], [900, -900 * (S / C)], H, [da, db], 'top').pts;
  // Řez, který přesahuje horní líc (vodorovně, pod úhlem), zabere šířku navíc.
  const [left, right] = [Math.min(0, tip[0][0]), Math.max(0, tip[1][0] - tip[2][0])];
  const side = cb.kind === 'miter' || ca.kind === 'miter' ? 50 : 0;
  const L = Math.min((w - 170 - side + left - right) / C, (h - 130 - H) / S);
  // Sousední prvek u konce posune trám o půl své šířky doleva.
  const x0 = (w - L * C) / 2 - (left + right) / 2 - 17;
  const A: P2 = [x0, h / 2 + (S * L) / 2 - (C * H) / 2];
  const B: P2 = [A[0] + u[0] * L, A[1] + u[1] * L];
  const { pts } = beamShape(A, B, H, [da, db], 'top');
  const [a2, b2] = pts;
  const lines = grain(t).map((q) => `<path class="hs" d="${path([mix(A, a2, q), mix(B, b2, q)])}"/>`);
  const roof = cb.kind === 'roof' ? 14 : 0;
  const cut = (k: string, p: P2, q: P2) => `<path class="cutl" data-d="${k}" d="${path([p, q])}"/>`;
  const body =
    around(ca.kind, 'start', A, a2, H) +
    around(cb.kind, 'end', B, b2, H) +
    `${poly('bc', pts)}${lines.join('')}${poly('lo lo1', pts)}` +
    gap(mix(A, B, 0.5), u, down, H) +
    cut('ca', A, a2) +
    cut('cb', B, b2) +
    label(
      'ca',
      'Začátek',
      ca,
      [Math.max(12, A[0] + 4), Math.min(h - 40, Math.max(A[1], a2[1]) + 17)],
      'start',
    ) +
    label('cb', 'Konec', cb, [B[0] - 14, B[1] - 30 - roof], 'end') +
    note([w / 2, h - 18], 'sklon je příklad; u nakresleného trámu platí jeho vlastní');
  return picture(w, h, body, { label: 'Zakončení trámu z boku', cls: 'lp mp' });
}
