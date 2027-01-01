// Obrázkové volby sekcí stěny, desky a střechy (maketa ostatních prvků, refTile / fnTile / vTile / gutT / fasT):
// schémata bez textu, modře to, co volba mění. Dlaždice podbití kreslí skutečný okap typu.
import { roofEaveCut, type LayerWrap, type Model, type ReferenceLine, type RoofType } from '@bim-light/core';
import { picture, uid, type Mapper } from '../window-picture/base.ts';
import { Ink, layerShape, typeOutline } from './layer-shape.ts';

const tile = (body: string, w = 62, h = 44): string => picture(w, h, body, { cls: 'lp sm' });
const r = (cls: string, x: number, y: number, w: number, h: number) =>
  `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
const p = (cls: string, d: string) => `<path class="${cls}" d="${d}"/>`;

const REF_X: Record<ReferenceLine, number> = { face: 54, axis: 31, 'opp-face': 8, 'core-face': 50 };
/** Referenční čára ve stěně (vně vlevo). */
export const refTile = (k: ReferenceLine): string =>
  tile(
    r('yi', 8, 6, 18, 32) + r('yc', 26, 6, 24, 32) + r('yf', 50, 6, 4, 32) + p('ts', `M${REF_X[k]} 1.5V42.5`),
  );

/** Konec stěny (vně nahoře): zahnutý povrch modře; u otvoru s rámem okna. */
export function wrapTile(k: LayerWrap, kind: 'opening' | 'end'): string {
  const hole = kind === 'opening';
  const x = hole ? 42 : 46;
  const [out, inside] = [k === 'exterior' || k === 'both', k === 'interior' || k === 'both'];
  const face = (on: boolean, y: number, to: number) =>
    p(on ? 'ts' : 'en0', `M4 ${y}H${x}${on ? `V${to}` : ''}`);
  // Sama strana překryje na volném konci celé čelo.
  const end = (from: number) => (hole ? (from === 6 ? 15 : 24) : k === 'both' ? 22 : 44 - from);
  return tile(
    `<g class="wt">${r('yi', 4, 6, x - 4, 12)}${r('yc', 4, 18, x - 4, 20)}</g>` +
      (hole ? r('en2', 42, 15, 14, 9) : '') +
      p('en0', `M${x} 6V38`) +
      face(out, 6, end(6)) +
      face(inside, 38, end(38)),
  );
}

const T = (body: string) => tile(body, 66, 44);
export const FUNCTION_TILES = {
  structure: T(r('en0', 4, 4, 8, 36) + r('en0', 54, 4, 8, 36) + r('yc', 4, 17, 58, 11)),
  base: T(r('en0', 25, 4, 16, 10) + r('yc', 4, 14, 58, 11) + r('en1', 4, 25, 58, 12)),
  floor: T(r('en1', 4, 24, 58, 12) + r('yi', 4, 16, 58, 8) + r('yc', 4, 11, 58, 5)),
  ceiling: T(
    p('en0', 'M4 34L33 6L62 34') +
      r('yi', 13, 27, 40, 8) +
      p('yc', 'M13 27h4v8h-4zM31 27h4v8h-4zM49 27h4v8h-4z'),
  ),
  roof: T(
    r('en1', 54, 8, 8, 30) +
      r('yc', 4, 30, 50, 8) +
      p('yi', 'M4 30V25L54 18V30Z') +
      p('tm', 'M4 24L50 17.5L53.5 12'),
  ),
} as const;

export const VARIABLE_TILES = {
  none: T(r('yc', 4, 26, 58, 10) + r('yi', 4, 12, 58, 14)),
  slope: T(r('yc', 4, 26, 58, 10) + p('yi', 'M4 26V21L62 8V26Z') + p('tm', 'M4 21L62 8')),
  level: T(
    p('yc', 'M4 27L62 21V36H4Z') +
      p('la', 'M12 26v-13M9 13h6M33 24v-11M30 13h6M54 22v-9M51 13h6') +
      r('yi', 4, 7, 58, 6),
  ),
} as const;

const gutter = (d: string) => T(p('en1', 'M44 6h8v32h-8z') + (d && p('tg', d)) + p('en0', 'M62 4L36 12'));
export const GUTTER_TILES = {
  none: gutter(''),
  half: gutter('M44 12v3a13 13 0 0 1-26 0'),
  box: gutter('M44 12v18H19V15'),
} as const;

const house = p('en0', 'M4 32L33 8L62 32M10 27v13h46V27');
const eaves = p('ts', 'M2 33.5h9M55 33.5h9');
export const FASCIA_TILES = {
  none: T(house),
  eave: T(house + eaves),
  'eave-gable': T(house + eaves + p('ts', 'M4 32L33 8L62 32')),
} as const;

const WOOD = { thickness: 20 };
/** Podhled nebo čelo dutého okapu. */
const BOARDS: readonly (string | undefined)[] = ['soffit', 'fascia'];
/** Okap typu s podbitím podle volby, bez prkna a žlabu. */
export function soffitTile(
  m: Model,
  type: RoofType,
  k: 'none' | 'parallel' | 'horizontal' | 'hollow',
): string {
  const [w, h] = [108, 62];
  const o = type.overhang ?? { offset: 0, eave: null, gable: null };
  const materialId = o.eave?.materialId ?? Object.keys(m.materials)[0] ?? '';
  const eave = k === 'none' ? null : { ...WOOD, materialId, placement: k };
  const shown: RoofType = { ...type, overhang: { ...o, eave }, edgeProfiles: { fascia: null, gutter: null } };
  const s = 0.072;
  const map: Mapper = (x, y) => [62 + x * s, 27 - y * s];
  const ink = new Ink(m, uid());
  const c = ink.of(roofEaveCut(m, shown, 260, 520));
  const body =
    c.env.map((x) => layerShape(ink, x, map, { env: true })).join('') +
    typeOutline(c.own, map) +
    c.own.map((x) => layerShape(ink, x, map)).join('') +
    c.own
      .filter((x) => BOARDS.includes(x.part))
      .map((x) => `<g class="on2">${layerShape(ink, x, map)}</g>`)
      .join('');
  return picture(w, h, ink.defs() + body, { cls: 'lp sm' });
}
