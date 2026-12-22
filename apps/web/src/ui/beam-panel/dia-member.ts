// Schémata spojených prvků krovu (maketa panelu trámů, část 3): pásek mezi sloupkem a vaznicí podélně,
// dvojice kleštin mezi krokvemi příčně, plná vazba na hřebeni a kopie v rozteči v půdorysu.
import {
  arc,
  dec1,
  diagram,
  dim,
  f1,
  ground,
  hotLine,
  line,
  mm,
  path,
  poly,
  rad,
  text,
} from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { beamShape } from './dia-side.ts';

export interface BraceInputPic {
  readonly angle: number;
  /** Výška spodní hrany pásku na líci sloupku od podlahy. */
  readonly foot: number;
  readonly side: 1 | -1;
  /** Výška spodního líce vaznice nad podlahou. */
  readonly height: number;
  /** Vzdálenost spoje od osy sloupku; null = pásek vaznici nezasáhne (červeně). */
  readonly arm: number | null;
}

const PURLIN_Y = 40;

/** Pásek: x sloupku, líc sloupku, výška napojení a obrys pásku (px). */
function braceShape(o: BraceInputPic, w: number, base: number) {
  const px = o.side > 0 ? 78 : w - 78;
  const k = (base - PURLIN_Y) / Math.max(600, o.height);
  const slope = Math.tan(rad(Math.max(15, Math.min(75, o.angle))));
  const t = 9 * Math.hypot(1, slope);
  const y = Math.max(PURLIN_Y + t + 4, Math.min(base - 6, base - o.foot * k));
  const x = px + o.side * 7;
  // Vodorovný doběh k vaznici; delší než obrázek se zkrátí na jeho okraj.
  const run = (q: number) => Math.min((q - PURLIN_Y) / slope, w - 108);
  const pts: P2[] = [
    [x, y],
    [x + o.side * run(y), PURLIN_Y],
    [x + o.side * run(y - t), PURLIN_Y],
    [x, y - t],
  ];
  return { px, x, y, pts, slope, joint: x + o.side * run(y - t / 2) };
}

export function bracePicture(o: BraceInputPic, w: number, h: number): string {
  const base = h - 14;
  const { px, x, y, pts, slope, joint } = braceShape(o, w, base);
  const { side } = o;
  const xd = px - side * 26;
  const label = `${dec1(o.angle)}°`;
  const angle: P2 = side > 0 ? [0, o.angle] : [180, 180 - o.angle];
  const body =
    ground(w, base) +
    `<rect class="k" x="12" y="${PURLIN_Y - 14}" width="${w - 24}" height="14"/>` +
    `<rect class="k" x="${px - 7}" y="${PURLIN_Y}" width="14" height="${base - PURLIN_Y}"/>` +
    line('ax', [px, PURLIN_Y - 20], [px, base + 4]) +
    poly(o.arm === null ? 'm bad' : 'm', pts) +
    hotLine('foot', [x, y], [x + side * 12, y - 12 * slope]) +
    hotLine('bside', [px + side * 16, PURLIN_Y + 9], [px + side * 44, PURLIN_Y + 9], 'he ar') +
    arrowHead('bside', [px + side * 44, PURLIN_Y + 9], side) +
    dim([xd, base], [xd, y], mm(o.foot), {
      at: [xd - side * 5, (base + y) / 2],
      anchor: side > 0 ? 'end' : 'start',
      k: 'foot',
      ext: [
        [
          [xd - side * 4, y],
          [x, y],
        ],
      ],
    }) +
    line('e', [x, y], [x + side * 34, y]) +
    arc([x, y], 24, angle, label, { k: 'angle', gap: 13 }) +
    (o.arm === null
      ? ''
      : dim([px, PURLIN_Y - 21], [joint, PURLIN_Y - 21], mm(o.arm), {
          side: side > 0 ? -7 : 7,
          result: true,
        })) +
    text([px + side * 12, base - 6], 'sloupek', { anchor: side > 0 ? 'start' : 'end', soft: true }) +
    text([side > 0 ? w - 14 : 14, PURLIN_Y - 3.5], 'vaznice', {
      anchor: side > 0 ? 'end' : 'start',
      soft: true,
    });
  return diagram(w, h, body, `Pásek: ${mm(o.foot)} mm od podlahy, úhel ${label}`);
}

const arrowHead = (k: string, [x, y]: P2, side: 1 | -1) =>
  `<path class="he ar" data-d="${k}" d="M${f1(x - side * 5)} ${f1(y - 4)}L${f1(x)} ${f1(y)}L${f1(x - side * 5)} ${f1(y + 4)}"/>`;

/** Příčný řez: dvojice kleštin mezi krokvemi, výška osy nad podlažím. */
export function collarPicture(o: { z: number; slope: number }, w: number, h: number): string {
  const base = h - 14;
  const eave = base - 16;
  const tan = Math.tan(rad(Math.max(15, Math.min(60, o.slope))));
  const half = Math.min(86, (eave - 16) / tan);
  const [cx, top] = [w / 2 - 30, eave - half * tan];
  const [yk, xk] = [eave - (eave - top) * 0.5, half * 0.5];
  const up: P2 = [0, -1];
  const sides = ([-1, 1] as const)
    .map((s) => {
      const foot: P2 = [cx + s * (half + 12), eave + 12 * tan];
      const rafter = beamShape(foot, [cx, top], 8, [up, up], s < 0 ? 'top' : 'bottom').pts;
      return `${poly('k', rafter)}<rect class="kw" x="${f1(cx + s * half - 7)}" y="${eave}" width="14" height="${base - eave}"/>`;
    })
    .join('');
  const xd = cx + half + 26;
  const body =
    ground(w, base) +
    sides +
    `<rect class="m" x="${f1(cx - xk - 12)}" y="${f1(yk - 4.5)}" width="${f1(2 * xk + 24)}" height="9"/>` +
    line('ax', [cx - xk - 20, yk], [cx + xk + 20, yk]) +
    dim([xd, base], [xd, yk], mm(o.z), {
      at: [xd + 5, (base + yk) / 2],
      anchor: 'start',
      k: 'cz',
      ext: [
        [
          [cx + xk + 20, yk],
          [xd + 4, yk],
        ],
      ],
    });
  return diagram(w, h, body, `Kleštiny: osa ${mm(o.z)} mm nad podlažím`);
}

/** Plné vazby na hřebeni: vzdálenost vybrané vazby od začátku hřebene. */
export function trussPicture(
  o: { along: number; count: number; index: number },
  w: number,
  h: number,
): string {
  const [x0, x1, y] = [16, w - 16, 22];
  const at = (i: number) => x0 + ((x1 - x0) * (i + 0.5)) / Math.max(1, o.count);
  const bars = Array.from(
    { length: o.count },
    (_, i) =>
      `<rect class="${i === o.index ? 'm' : 'gh2'}" x="${f1(at(i) - 3)}" y="${y - 12}" width="6" height="24"/>`,
  ).join('');
  const xa = at(o.index);
  const body =
    `<path class="k" d="M${x0} ${y - 3}H${x1}v6H${x0}Z"/>${bars}` +
    dim([x0, h - 14], [xa, h - 14], mm(o.along), {
      side: 8,
      k: 'along',
      ext: [
        [
          [x0, y + 4],
          [x0, h - 10],
        ],
        [
          [xa, y + 13],
          [xa, h - 10],
        ],
      ],
    }) +
    (xa < w * 0.6 ? text([x1, h - 6], 'hřeben', { anchor: 'end', soft: true }) : '');
  return diagram(w, h, body, `Plná vazba ${mm(o.along)} mm od začátku hřebene`);
}

/** Kopie v rozteči: půdorys prvku a jeho kopií s kótou rozteče. */
export function arrayPicture(o: { count: number; spacing: number }, w: number, h: number): string {
  const n = Math.min(4, Math.max(1, o.count));
  const gap = 34;
  const x0 = w / 2 - (n * gap) / 2;
  const y = h / 2 - 8;
  const bar = (x: number, cls: string) =>
    `<rect class="${cls}" x="${x - 3}" y="12" width="6" height="${h - 37}"/>`;
  const copies = Array.from({ length: n }, (_, i) => bar(x0 + (i + 1) * gap, 'gh2')).join('');
  const arrow = `${path([
    [x0 + 8, y],
    [x0 + n * gap - 8, y],
  ])}m-5 -4l5 4l-5 4`;
  const body =
    bar(x0, 'm') +
    copies +
    dim([x0, h - 15], [x0 + gap, h - 15], mm(o.spacing), { side: 8, k: 'spacing' }) +
    `<path class="arw" d="${arrow}"/><path class="he ar" data-d="dir" d="${arrow}"/>` +
    (o.count > 4 ? text([x0 + n * gap + 10, h / 2 - 4], `… ${o.count}×`, { soft: true }) : '');
  return diagram(w, h, body, `Kopie ${o.count}× po ${mm(o.spacing)} mm`);
}
