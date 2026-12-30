// Plocha povrchu zblízka (maketa povrch.mjs, area): výsek s kótami dílce a zvětšenou spárou; čárová šrafa má kótu
// rozteče. Kóty jsou u skutečného dílce spárořezu z jádra, i natočeného.
import { patternPitch, type TilePiece } from '@bim-light/core';
import { dec1, dim, f1, mm, path } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { note } from '../layer-picture/notes.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { clipped, picture, rect, type Mapper, uid } from '../window-picture/base.ts';
import { layoutOf, patch, shaded, shownSize, skin, type SurfaceLook } from './look.ts';
import { esc } from '../kit/svg-html.ts';

/** Klíče měr v náhledu. */
export const FACE_KEYS = 'col ncs';

const SIZES = [
  [2400, 1600],
  [3600, 2400],
  [4800, 3200],
  [7200, 4800],
] as const;

/** Velikost výseku: malý dílec 1 200 × 800, jinak tak, aby byl vidět celý dílec; čáry aspoň osmkrát. */
function windowOf(l: SurfaceLook): readonly [number, number] {
  const t = shownSize(l);
  if (!t) {
    const pitch = l.hatch ? patternPitch(l.hatch) : Infinity;
    if (!Number.isFinite(pitch)) return [1200, 800];
    const w = [300, 600, 1200, 2400, 4800].find((x) => x >= pitch * 8) ?? pitch * 8;
    return [w, (w * 2) / 3];
  }
  const cell = t.w * t.h;
  if (cell < 2500) return [600, 400];
  if (cell <= 90000 && t.w < 1000 && t.h < 700) return [1200, 800];
  const need = Math.max(t.w / 0.85, (t.h / 0.85) * 1.5);
  return SIZES.find(([w]) => w >= need) ?? [need, (need * 2) / 3];
}

interface Frame {
  readonly l: SurfaceLook;
  readonly at: Mapper;
  readonly s: number;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly R: number;
}

/** Celý dílec v druhé řadě odspodu, nejblíž středu šířky. */
function sample(l: SurfaceLook, w: number, h: number): TilePiece | undefined {
  const t = shownSize(l);
  const whole = layoutOf(l, patch(w, h))?.pieces.filter((p) => p.whole) ?? [];
  if (!t) return undefined;
  const target = l.angle ? h / 2 : Math.min(h / 2, t.h * 1.5);
  const far = (p: TilePiece) => {
    const ring = p.polygons[0]?.outer ?? [];
    const c = ring.reduce((a, q) => [a[0] + q.x / ring.length, a[1] + q.y / ring.length] as P2, [0, 0] as P2);
    return Math.hypot(c[0] - w / 2 + t.w * 0.4, (c[1] - target) * 1.4);
  };
  return whole.reduce<TilePiece | undefined>((b, p) => (!b || far(p) < far(b) ? p : b), undefined);
}

/** Rohy dílce v px od levého dolního proti směru hodin; u kazet osy profilů. */
function cornersOf(f: Frame, p: TilePiece): P2[] {
  const a = (f.l.angle * Math.PI) / 180;
  const [u, v]: [P2, P2] = [
    [Math.cos(a), Math.sin(a)],
    [-Math.sin(a), Math.cos(a)],
  ];
  const ring = p.polygons[0]?.outer ?? [];
  const across = ring.map((q) => q.x * u[0] + q.y * u[1]);
  const along = ring.map((q) => q.x * v[0] + q.y * v[1]);
  const e = f.l.grid ? (f.l.tile?.joint ?? 0) / 2 : 0;
  const [u0, u1] = [Math.min(...across) - e, Math.max(...across) + e];
  const [v0, v1] = [Math.min(...along) - e, Math.max(...along) + e];
  return (
    [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ] as P2[]
  ).map(([x, y]) => f.at(x * u[0] + y * v[0], x * u[1] + y * v[1]));
}

const HOT = 'stroke:var(--hot);fill:none';
const opt = (k: string, d: string, style: string) =>
  `<path data-d="${k}" class="opt" style="${style}" d="${d}"/>`;

/** Kóty dílce: rovný spárořez u okraje výseku, natočený přímo u dílce. */
function tileDims(f: Frame, c: readonly P2[]): string {
  const t = shownSize(f.l);
  const [a, b, , d] = c;
  if (!t || !a || !b || !d) return '';
  const [w, h] = [dec1Mm(t.w), dec1Mm(t.h)];
  if (f.l.angle % 360)
    return dim(d, c[2] ?? d, w, { k: 'tw', side: -9 }) + dim(a, d, h, { k: 'th', side: -9 });
  const [yt, xl] = [f.y0 - 16, f.x0 - 16];
  const up = (x: number) => [[x, yt - 4] as P2, [x, f.y0] as P2] as const;
  const left = (y: number) => [[xl - 4, y] as P2, [f.x0, y] as P2] as const;
  return (
    dim([a[0], yt], [b[0], yt], w, { k: 'tw', side: -10, ext: [up(a[0]), up(b[0])] }) +
    dim([xl, a[1]], [xl, d[1]], h, { k: 'th', side: -10, ext: [left(d[1]), left(a[1])] })
  );
}
const dec1Mm = (v: number) => (Number.isInteger(v) ? mm(v) : dec1(v));

/** Zvýraznění: dílec, posun řad, celá plocha, úhel a počátek kladení. */
function marks(f: Frame, c: readonly P2[], pieces: readonly TilePiece[], bond: boolean): string {
  const all = path([
    [f.x0, f.y0],
    [f.x1, f.y0],
    [f.x1, f.y1],
    [f.x0, f.y1],
  ]);
  const tint = 'fill:color-mix(in srgb, var(--hot) 22%, transparent);stroke:var(--hot);stroke-width:2';
  const joints = pieces.map((p) => cornersOf(f, p)).map((q) => path([q[0] ?? [0, 0], q[3] ?? [0, 0]]));
  const turn = f.l.angle || 30;
  const r = (turn * Math.PI) / 180;
  const at = (q: number, a: number) => `${f1(f.x0 + q * Math.cos(a))} ${f1(f.y1 - q * Math.sin(a))}`;
  const angle = `M${at(92, 0)}L${at(0, 0)}L${at(90, r)}M${at(70, 0)}A70 70 0 ${Math.abs(turn) > 180 ? 1 : 0} ${turn > 0 ? 0 : 1} ${at(70, r)}`;
  return (
    (c.length ? opt('tw th', `${path(c)}Z`, tint) : '') +
    (bond ? opt('bond', joints.join(''), `${HOT};stroke-width:3`) : '') +
    opt(FACE_KEYS, `${all}Z`, `${HOT};stroke-width:3`) +
    `<g data-d="rot" class="opt"><path style="stroke:var(--paper);stroke-width:6;fill:none" d="${angle}"/>` +
    `<path style="${HOT};stroke-width:2.2" d="${angle}"/></g>`
  );
}

/** Kruh se zvětšenou spárou u rohu `p` (dílec vlevo nahoře od něj). */
function jointZoom(f: Frame, p: P2, id: string): string {
  const { l, R } = f;
  const g = l.tile?.joint ?? 0;
  const c: P2 = [f.x1 + R * 0.28, f.y1 - R * 0.75];
  const q = Math.min(R / 26, (R * 0.42) / (g / 2 + 4));
  const gap = Math.max(g * q, 1);
  const a = (-l.angle * Math.PI) / 180;
  const turned = (x: number, y: number): P2 => [
    c[0] + x * Math.cos(a) - y * Math.sin(a),
    c[1] + x * Math.sin(a) + y * Math.cos(a),
  ];
  const far = R * 1.5;
  const box = (x0: number, y0: number, x1: number, y1: number) =>
    `<path style="fill:${esc(shaded(l.color, 1))};stroke:none" d="${path([turned(x0, y0), turned(x1, y0), turned(x1, y1), turned(x0, y1)])}Z"/>`;
  const h = gap / 2;
  const below =
    (l.tile?.bond ?? 'stack') === 'stack'
      ? box(-far, h, -h, far) + box(h, h, far, far)
      : box(-far, h, far, far);
  const disc = (r: number, style: string, k = '') =>
    `<circle${k && ` data-d="${k}"`} cx="${f1(c[0])}" cy="${f1(c[1])}" r="${f1(r)}" style="${style}"/>`;
  const x = -R * 0.45;
  const label = turned(x - 13, -h - 12);
  const ends: [P2, P2] = [turned(x, -h), turned(x, h)];
  return (
    `<path class="en0" d="${path([
      [p[0] + 7, p[1]],
      [c[0] - R * 0.96, c[1] - R * 0.28],
    ])}"/>` +
    `<circle class="en0" style="stroke:var(--ink)" cx="${f1(p[0])}" cy="${f1(p[1])}" r="7"/>` +
    disc(R + 4, 'fill:var(--paper)') +
    `<clipPath id="${id}"><circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="${R}"/></clipPath><g clip-path="url(#${id})">` +
    disc(R, `fill:${esc(l.line)}`, 'jcol') +
    box(-far, -far, -h, -h) +
    box(h, -far, far, -h) +
    below +
    opt(
      'gap jcol',
      path([turned(-far, 0), turned(far, 0)]),
      `${HOT};stroke-width:${f1(Math.max(3, gap))};opacity:.4`,
    ) +
    `</g><circle class="en0" cx="${f1(c[0])}" cy="${f1(c[1])}" r="${R}"/>` +
    `<g class="sf-gap">${dim(ends[0], ends[1], dec1(g), { k: 'gap', at: label })}</g>` +
    note([c[0], c[1] + R + 15], l.grid ? 'profil, zvětšeno' : 'spára, zvětšeno')
  );
}

/** Kóta rozteče čárové šrafy mezi dvěma sousedními čarami u středu výseku. */
function pitchDim(f: Frame, w: number, h: number): string {
  const fams = f.l.hatch?.families.flatMap((x) => (x.kind === 'lines' ? [x] : [])) ?? [];
  const fam = fams.reduce<(typeof fams)[number] | undefined>(
    (b, x) => (!b || x.spacing < b.spacing ? x : b),
    undefined,
  );
  if (!fam) return '';
  const a = ((fam.angle + f.l.angle) * Math.PI) / 180;
  const n: P2 = [-Math.sin(a), Math.cos(a)];
  const shift = fam.shift ?? 0;
  const k = Math.round(((w / 2) * n[0] + (h / 2) * n[1] - shift) / fam.spacing);
  const off = (i: number) => (k + i) * fam.spacing + shift - (w / 2) * n[0] - (h / 2) * n[1];
  const p = (i: number) => f.at(w / 2 + n[0] * off(i), h / 2 + n[1] * off(i));
  const [p0, p1] = [p(0), p(1)];
  const text = dec1Mm(fam.spacing);
  if (Math.abs(n[1]) < 0.01) {
    const y = f.y0 - 16;
    const up = (x: number) => [[x, y - 4] as P2, [x, f.y0] as P2] as const;
    return dim([p0[0], y], [p1[0], y], text, {
      k: 'tw',
      side: n[0] < 0 ? 10 : -10,
      ext: [up(p0[0]), up(p1[0])],
    });
  }
  if (Math.abs(n[0]) < 0.01) {
    const x = f.x0 - 16;
    const left = (y: number) => [[x - 4, y] as P2, [f.x0, y] as P2] as const;
    return dim([x, p0[1]], [x, p1[1]], text, { k: 'tw', side: -10, ext: [left(p0[1]), left(p1[1])] });
  }
  return `<g class="sf-gap">${dim(p0, p1, text, { k: 'tw', at: [p1[0] + 20, p1[1] - 4] })}</g>`;
}

/** Výsek plochy s mírami. */
export function areaPicture(l: SurfaceLook, { w, h }: StageSize): string {
  const id = uid();
  const [aw, ah] = windowOf(l);
  const R = w > 800 ? 110 : 74;
  const room = w - 70 - R * 1.2;
  const s = Math.min(room / aw, (h - 130) / ah);
  const x0 = 58 + Math.max(0, (room - aw * s) / 2);
  const y0 = 66 + Math.max(0, (h - 130 - ah * s) / 2);
  const [x1, y1] = [x0 + aw * s, y0 + ah * s];
  const at: Mapper = (u, v) => [x0 + u * s, y1 - v * s];
  const f: Frame = { l, at, s, x0, y0, x1, y1, R };
  const tile = sample(l, aw, ah);
  const c = tile ? cornersOf(f, tile) : [];
  const near = tile ? (layoutOf(l, patch(aw, ah))?.pieces ?? []) : [];
  const rows = near.filter((p) => p.whole && p.row < (tile?.row ?? 0) + 4 && p.row > (tile?.row ?? 0) - 2);
  const joints = rows.filter((p) => Math.abs(p.col - (tile?.col ?? 0)) < 1);
  const face = `<g data-d="${FACE_KEYS} face">${clipped(id, [x0, y0], [x1, y1], skin(l, patch(aw, ah), at))}</g>`;
  const body =
    face +
    rect('en0', [x0, y0], [x1, y1]) +
    clipped(`${id}m`, [x0 - 2, y0 - 2], [x1 + 2, y1 + 2], marks(f, c, joints, !!l.tile)) +
    (c.length ? tileDims(f, c) + jointZoom(f, c[1] ?? [x1, y1], `${id}z`) : pitchDim(f, aw, ah)) +
    note([x0, y1 + 20], `výsek ${mm(aw)} × ${mm(ah)} mm`, 'start');
  return picture(w, h, body, { label: 'Plocha povrchu se spárami', cls: 'lp sf' });
}
