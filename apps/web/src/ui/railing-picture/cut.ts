// Svislý řez zábradlím a hranou desky se zvětšeným madlem (docs/maketa-editor-typu-ostatni.md 2.5). Výšky a průřezy
// dílů dává jádro (railingParts); patka a úchyty sloupku jsou jen naznačené, program je jako díly nemá.
import { isRoundRail, SIDE_GAP, type RailBar, type RailingType } from '@bim-light/core';
import { dim, f1, mm, path } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { note, wave } from '../layer-picture/notes.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, uid } from '../window-picture/base.ts';
import { HEIGHT, twoFields } from './elevation.ts';
import { group, quad, railShape } from './shapes.ts';

interface Frame {
  readonly s: number;
  readonly X: (x: number) => number;
  readonly Y: (z: number) => number;
  /** Osa zábradlí (px). */
  readonly axis: number;
  readonly side: boolean;
}

function frameOf(t: RailingType, { w, h }: StageSize): Frame {
  const s = (h - 110) / 1420;
  const X = (x: number) => w * 0.36 + x * s;
  const side = t.posts.mount === 'side';
  const half = Math.max(t.posts.depth * s, 9) / 2;
  const axis = side ? X(0) + Math.max(SIDE_GAP * s, 7) + half : X(-80);
  return { s, X, Y: (z) => h - 40 - (z + 330) * s, axis, side };
}

/** Levý konec desky; ve velkém okně zůstane vlnovka v obrázku. */
const slabLeft = (X: Frame['X']): number => Math.max(X(-800), 16);

function slab({ X, Y }: Frame, id: string): string {
  const hatch =
    `<defs><pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
    '<path class="hs e" d="M0 0v6"/></pattern></defs>';
  const [l, r] = [slabLeft(X), X(0)];
  return (
    hatch +
    quad('env', [l, Y(-80)], [r, Y(-280)]) +
    `<path style="fill:url(#${id})" d="${path([
      [l, Y(-80)],
      [r, Y(-80)],
      [r, Y(-280)],
      [l, Y(-280)],
    ])}Z"/>` +
    quad('en2', [l, Y(0)], [r, Y(-80)]) +
    `<path class="gl" d="M${f1(l)} ${f1(Y(0))}H${f1(r)}"/>` +
    quad('pap', [l - 6, Y(20)], [l + 1, Y(-300)]) +
    wave([l, Y(20)], [l, Y(-300)])
  );
}

function post(f: Frame, t: RailingType, bar: RailBar | undefined): string {
  if (!bar) return '';
  const { axis, X, Y, s } = f;
  const half = Math.max(t.posts.depth * s, 9) / 2;
  const body = quad('m2', [axis - half, Y(bar.b.z)], [axis + half, Y(bar.a.z)]);
  if (!f.side) return body + quad('m2', [axis - 60 * s, Y(0) - 3], [axis + 60 * s, Y(0)]);
  const [x, foot] = [X(0), bar.a.z];
  const clip = (z: number) => quad('m2', [x, Y(z) - 3.5], [axis - half, Y(z) + 3.5]);
  return body + quad('m2', [x, Y(foot * 0.15)], [x + 4, Y(foot)]) + clip(foot * 0.3) + clip(foot * 0.85);
}

function infill({ axis, Y, s }: Frame, t: RailingType): string {
  const parts = twoFields(t);
  const half = (d: number, min: number) => Math.max(d * s, min) / 2;
  const bar = parts.bars.find((b) => b.kind === 'bar');
  if (bar) return quad('m2', [axis - half(bar.d, 4), Y(bar.b.z)], [axis + half(bar.d, 4), Y(bar.a.z)]);
  const panel = parts.panels[0];
  if (panel) {
    const [a, , c] = panel.quad;
    const k = half(panel.t, 4);
    return quad(panel.kind === 'glass' ? 'gls' : 'm2', [axis - k, Y(c.z)], [axis + k, Y(a.z)]);
  }
  const cables = parts.bars.filter((b) => b.kind === 'cable' && b.a.x < t.posts.spacing / 2);
  return cables
    .map((b) => `<circle class="m2" cx="${f1(axis)}" cy="${f1(Y(b.a.z))}" r="${f1(half(b.d, 3.4))}"/>`)
    .join('');
}

/** Zvětšený spoj madla a sloupku v kroužku. */
function detail(f: Frame, t: RailingType, { w, h }: StageSize, id: string): string {
  const big = w > 800;
  const R = big ? 130 : 88;
  const c: P2 = [w * 0.36 + (big ? 330 : 214), h * 0.36];
  const { width, depth, profile } = t.topRail;
  const own = t.posts.width > 0 ? t.posts.depth : 0;
  const q = R / (62 * Math.max(1, width / 46, depth / 46, own / 46));
  const from: P2 = [f.axis, f.Y(HEIGHT - depth / 2)];
  const rail: P2 = [c[0], c[1] - 4 * q];
  const [hw, hh] = [(width / 2) * q, (depth / 2) * q];
  // Sloupek dosedá na spodek madla; pod trubku se protáhne, aby mezi nimi nebyla mezera.
  const seat = isRoundRail(profile) ? rail[1] : rail[1] + hh;
  const stem = own ? quad('m2', [c[0] - (own / 2) * q, seat], [c[0] + (own / 2) * q, c[1] + R + 4]) : '';
  const y = rail[1] - hh - 10;
  const low = c[1] + 0.68 * R;
  const across = dim([c[0] - hw, y], [c[0] + hw, y], mm(width), { k: 'rail', side: -9 });
  const upright = dim([c[0] + hw + 10, rail[1] + hh], [c[0] + hw + 10, rail[1] - hh], mm(depth), {
    ...{ k: 'raild', side: 10 },
  });
  const round = profile === 'round' || profile === 'wood-round';
  const under = dim([c[0] - (own / 2) * q, low], [c[0] + (own / 2) * q, low], mm(own), {
    k: 'post',
    side: -9,
  });
  return (
    `<path class="en0" d="${path([
      [from[0] + 14, from[1] + 3],
      [c[0] - R * 0.98, c[1] - R * 0.12],
    ])}"/>` +
    `<circle class="en0" cx="${f1(from[0])}" cy="${f1(from[1])}" r="14"/>` +
    `<clipPath id="${id}m"><circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="${R}"/></clipPath>` +
    `<circle class="pap" cx="${f1(c[0])}" cy="${f1(c[1])}" r="${R}"/>` +
    `<g clip-path="url(#${id}m)">${group('post', stem)}${group('rail raild', railShape(profile, rail, hw, hh))}</g>` +
    `<circle class="en0" cx="${f1(c[0])}" cy="${f1(c[1])}" r="${R}"/>` +
    `${across}${round ? '' : upright}${own ? under : ''}` +
    note([c[0], c[1] + R + 15], own ? 'madlo a sloupek, zvětšeno' : 'madlo, zvětšeno')
  );
}

function dims({ axis, X, Y, side, s }: Frame, t: RailingType): string {
  const x = axis + 40;
  const half = Math.max(t.posts.depth * s, 9) / 2;
  const at = (z: number, from: number): [P2, P2] => [
    [from, Y(z)],
    [x + 4, Y(z)],
  ];
  const height = dim([x, Y(0)], [x, Y(HEIGHT)], mm(HEIGHT), {
    ...{ k: 'hgt', side: 11, result: true },
    ext: [at(0, side ? X(0) + 6 : axis + 60 * s + 6)],
  });
  const { anchor } = t.posts;
  if (!side || t.posts.width <= 0 || anchor <= 0) return height;
  const down = { k: 'anc', side: 11, ext: [at(-anchor, axis + half + 4)] };
  return height + dim([x, Y(-anchor)], [x, Y(0)], mm(anchor), down);
}

export function cutPicture(t: RailingType, size: StageSize): string {
  const id = uid();
  const f = frameOf(t, size);
  const bar = twoFields(t).bars.find((b) => b.kind === 'post');
  const { width, depth, profile } = t.topRail;
  const rail = railShape(
    profile,
    [f.axis, f.Y(HEIGHT - depth / 2)],
    Math.max((width / 2) * f.s, 5),
    Math.max((depth / 2) * f.s, 3),
  );
  const body =
    slab(f, id) +
    group('post anc', post(f, t, bar)) +
    group('fill', infill(f, t)) +
    group('rail raild', rail) +
    dims(f, t) +
    detail(f, t, size, id) +
    note([(slabLeft(f.X) + f.X(0)) / 2, f.Y(-180)], 'deska') +
    note([slabLeft(f.X) + 10, f.Y(0) - 11], 'podlaha', 'start');
  return picture(size.w, size.h, body, { label: 'Zábradlí – řez kotvením', cls: 'lp mp' });
}
