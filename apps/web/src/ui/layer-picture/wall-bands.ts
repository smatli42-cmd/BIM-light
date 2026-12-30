// Stěna s výškovými pásy v náhledu typu (maketa ostatních prvků, stena.mjs full): celá výška s kótami pásů
// a zvětšený přechod vybraného pásu s ustoupením líce. Tvar dává řez výkresu (core/type-cut).
import { bandName, bandRecess, bandThickness, wallTypeFull, type TypeCutPart } from '@bim-light/core';
import { dim, f1, line, mm } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, rect, uid, type Mapper } from '../window-picture/base.ts';
import { Ink, layerShape, typeOutline } from './layer-shape.ts';
import { note } from './notes.ts';
import { layerViews } from './rows.ts';
import type { WallPicture } from './wall-cut.ts';
import { esc } from '../kit/svg-html.ts';

/** Klíč pásu v náhledu a v seznamu (b1 = nejnižší). */
export const bandKey = (i: number): string => `b${i + 1}`;

interface Zone {
  readonly k: string;
  readonly name: string;
  /** Výšky od paty a líce od vnějšího líce hlavního pásu (mm). */
  readonly z0: number;
  readonly z1: number;
  readonly x0: number;
  readonly x1: number;
  readonly height: number | null;
}

function zonesOf({ type }: WallPicture): { zones: Zone[]; total: number } {
  const main = type.bands.at(-1);
  const low = type.bands.reduce((s, b) => s + (b.height ?? 0), 0);
  const total = Math.max(3000, low + 800);
  let z = 0;
  const zones = type.bands.map((b, i): Zone => {
    const z0 = z;
    z = b.height === null ? total : z + b.height;
    const x0 = main ? bandRecess(main, b) : 0;
    const name = bandName(type, i).replace(' pás', '');
    return { k: bandKey(i), name, z0, z1: z, x0, x1: x0 + bandThickness(b), height: b.height };
  });
  return { zones, total };
}

/** Zvýraznění pásu při najetí na jeho řádek; klik na pás ho vybere. */
const hot = (z: Zone, map: Mapper): string => {
  const [a, b] = [map(z.x0, z.z1), map(z.x1, z.z0)];
  const d = `M${f1(a[0])} ${f1(a[1])}H${f1(b[0])}V${f1(b[1])}H${f1(a[0])}Z`;
  return `<g data-d="${esc(z.k)}"><path class="hz" d="${d}"/><path class="hit" d="${d}"/></g>`;
};

const layers = (ink: Ink, parts: readonly TypeCutPart[], map: Mapper): string =>
  typeOutline(parts, map) + parts.map((x) => layerShape(ink, x, map)).join('');

/** Zvětšený přechod pásu `j` a pásu nad ním. */
function step(ink: Ink, parts: readonly TypeCutPart[], zones: readonly Zone[], j: number, c: P2, R: number) {
  const [low, main] = [zones[j] as Zone, zones.at(-1) as Zone];
  const q = Math.min(0.5, (1.5 * R) / main.x1);
  const map: Mapper = (a, b) => [c[0] + (a - main.x1 / 2) * q, c[1] - (b - low.z1) * q];
  const id = ink.clip(`M${c[0] - R} ${c[1]}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0Z`);
  const y = c[1] + 26;
  const [a, b] = [map(0, 0)[0], map(low.x0, 0)[0]];
  // Ustoupení se měří od líce hlavního pásu; nula kótu nemá, zvýrazní se jen líc.
  const face = `<g data-d="bstep"><path class="he" d="M${f1(b)} ${f1(c[1])}V${f1(c[1] + R * 0.75)}"/></g>`;
  const recess =
    Math.abs(low.x0) < 0.05
      ? ''
      : dim([a, y], [b, y], mm(low.x0), {
          k: 'bstep',
          at: [Math.min(a, b) - 16, y],
          ext: [
            [
              [a, c[1]],
              [a, y + 4],
            ],
          ],
        });
  return (
    `<circle class="pap" cx="${f1(c[0])}" cy="${f1(c[1])}" r="${f1(R)}"/>` +
    `<g clip-path="url(#${id})">${layers(ink, parts, map)}${zones.map((z) => hot(z, map)).join('')}${face}</g>` +
    `<circle class="en0" cx="${f1(c[0])}" cy="${f1(c[1])}" r="${f1(R)}"/>${recess}` +
    note([c[0], c[1] + R + 14], 'přechod pásů, zvětšeno')
  );
}

/** Prodloužení vrstev vybraného krajního pásu: nahoře hlavní, dole nejnižší. */
function ends(p: WallPicture, zones: readonly Zone[], map: Mapper): string {
  const band = p.type.bands[p.band];
  const zone = zones[p.band];
  const main = p.type.bands.at(-1);
  if (!band || !zone || !main) return '';
  const sides = [
    ...(p.band === zones.length - 1 ? [{ key: 'extendTop', id: 'extt', z: zone.z1, by: 1 } as const] : []),
    ...(p.band === 0 ? [{ key: 'extendBottom', id: 'extb', z: zone.z0, by: -1 } as const] : []),
  ];
  return sides
    .flatMap(({ key, id, z, by }) => {
      let x = zone.x0;
      return layerViews(p.m, band.layers).map((l) => {
        const at = (x += l.layer.thickness) - l.layer.thickness / 2;
        const v = l.layer[key];
        if (!v) return '';
        const [a, b] = [map(at, z), map(at, z + by * v)];
        return dim(a, b, mm(v), { k: `${l.k} ${l.k}${id}`, at: [b[0], b[1] - by * 11] });
      });
    })
    .join('');
}

const label = (z: Zone, x: number, y: number): string =>
  `<text class="bnm" data-d="${esc(z.k)}" x="${f1(x)}" y="${f1(y)}" text-anchor="end" dominant-baseline="central">${esc(z.name)}</text>`;

/** Celá výška stěny s pásy, terénem, podlahou a stropem. */
export function wallBandsPicture(p: WallPicture, { w, h }: StageSize): string {
  const ink = new Ink(p.m, uid());
  const { zones, total } = zonesOf(p);
  const T = (zones.at(-1) as Zone).x1;
  const { own } = wallTypeFull(p.m, p.type, total);
  const big = w > 800;
  const s = (h - 64) / (total + 660);
  const x0 = big ? 230 : 150;
  const map: Mapper = (a, b) => [x0 + a * s, h - 30 - (b + 420) * s];
  const [X, Y] = [(a: number) => map(a, 0)[0], (b: number) => map(0, b)[1]];
  const reach = big ? 238 : 94;
  const [low] = zones as [Zone, ...Zone[]];
  const env =
    rect('en1', [X(0) - (big ? 46 : 32), Y(-120)], [X(low.x0), Y(-400)]) +
    line('gl', [X(0) - (big ? 46 : 32), Y(-120)], [X(low.x0), Y(-120)]) +
    rect('en2', [X(T), Y(0)], [X(T) + reach, Y(-150)]) +
    line('gl', [X(T), Y(0)], [X(T) + reach, Y(0)]) +
    rect('en1', [X(T * 0.35), Y(total + 210)], [X(T) + reach, Y(total)]);
  const xd = x0 - (big ? 60 : 44);
  const heights = zones.map((z) =>
    dim([xd, Y(z.z0)], [xd, Y(z.z1)], z.height === null ? 'zbytek' : mm(z.height), {
      k: z.k,
      side: -10,
      ext: [z.z0, z.z1].map((v) => [[xd - 4, Y(v)] as P2, [X(0), Y(v)] as P2] as const),
      result: z.height === null,
    }),
  );
  const names = zones.map((z) => label(z, xd - 22, Y((z.z0 + z.z1) / 2)));
  // Přechod vybraného pásu; u hlavního ten pod ním.
  const j = Math.min(p.band, zones.length - 2);
  const R = Math.min(big ? 175 : 124, h * 0.32);
  const c: P2 = [w - R - (big ? 100 : 22), h * 0.47];
  const from: P2 = [X(T / 2), Y((zones[j] as Zone).z1)];
  const r = Math.max(14, T * s * 0.4);
  const body =
    env +
    layers(ink, own, map) +
    zones.map((z) => hot(z, map)).join('') +
    `<circle class="en0" cx="${f1(from[0])}" cy="${f1(from[1])}" r="${f1(r)}"/>` +
    line('en0', [from[0] + r, from[1]], [c[0] - R, c[1] + R * 0.1]) +
    step(ink, own, zones, j, c, R);
  const notes =
    heights.join('') + names.join('') + ends(p, zones, map) + note([X(T) + reach, Y(0) - 9], '±0,000', 'end');
  return picture(w, h, ink.defs() + body + notes, { label: 'Celá výška stěny s pásy', cls: 'lp' });
}
