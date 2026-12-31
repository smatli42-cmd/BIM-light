// Obrázek kastlíku stínění ve Vlastnostech okna (docs/navrh-venkovni-zaluzie.md): svislý řez nadpražím s mírami
// kastlíku. Čísla jsou z jádra (shadingDetail), obrázek nic nepočítá.
import type { ShadingDetail } from '@bim-light/core';
import { dim, mm } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import {
  caption,
  corners,
  hatched,
  hatches,
  mapped,
  picture,
  pline,
  rect,
  uid,
  type Mapper,
} from './base.ts';

const SIZE = { w: 279, h: 210 };
/** Kolik mm je vidět pod kastlíkem a nad ním a kus nosné stěny. */
const BELOW = 260;
const ABOVE = 90;
const CORE = 130;

interface Scene {
  readonly d: ShadingDetail;
  readonly m: Mapper;
  readonly low: number;
  readonly high: number;
}

function wall({ d, m, high }: Scene, id: string): string {
  const { box: b } = d;
  const end = b.core + CORE;
  return d.layers
    .filter((l) => l.depth[0] < end - 1)
    .map(({ role, depth: [v0, v1] }) => {
      const cover = v1 <= b.depth[0] + 0.5 && b.mount !== 'exposed';
      const from = role === 'core' ? d.head : b.before - (cover ? b.values.coverDrop : 0);
      const pts = mapped(corners(v0, from, Math.min(v1, end), high), m);
      if (role === 'gap') return rect('air', m(v0, from), m(v1, high));
      return role === 'finish'
        ? rect('pl', m(v0, from), m(v1, high))
        : hatched(pts, id, role === 'core' ? 'm' : 'i');
    })
    .join('');
}

function box({ d, m, low }: Scene): string {
  const { box: b } = d;
  const [v0, v1] = b.depth;
  const inner = v0 + b.front;
  const half = 45;
  const slat = b.stack / 9;
  const slats = Array.from({ length: 8 }, (_, i) =>
    pline('lk', [
      m(b.axis - half, b.bottom + slat * (i + 0.5)),
      m(b.axis + half, b.bottom + slat * (i + 0.5)),
    ]),
  );
  return (
    rect('hole', m(v0, b.bottom), m(v1, b.top), 'shheight shdepth shoffset') +
    (b.board ? rect('sl', m(v0, b.top - b.board), m(v1, b.top), 'shboard') : '') +
    (b.front ? rect('sl', m(v0, b.bottom), m(inner, b.top), 'shfront') : '') +
    rect('m', m(b.axis - half, b.bottom), m(b.axis + half, b.bottom + b.stack), 'shkind') +
    slats.join('') +
    pline('sy', [m(b.axis, low), m(b.axis, b.bottom)], 'shrails')
  );
}

function dims({ d, m, low, high }: Scene): string {
  const { box: b } = d;
  const [v0, v1] = b.depth;
  const left = m(0, 0)[0] - 26;
  const y = m(0, high)[1] - 9;
  const right = m(b.core + CORE, 0)[0] + 12;
  const at = (x: number, z: number): P2 => [x, m(0, z)[1]];
  const wide = (a: number, c: number, k: string, result = false) =>
    dim([m(a, 0)[0], y], [m(c, 0)[0], y], mm(c - a), { k, result, side: -8 });
  return (
    dim(at(left, b.bottom), at(left, b.top), mm(b.height), { k: 'shheight', side: -8 }) +
    dim(at(right, b.bottom), at(right, b.bottom + b.stack), mm(b.stack), {
      k: 'shkind',
      result: true,
      side: 9,
    }) +
    wide(v0, v1, 'shdepth') +
    (b.mount !== 'exposed' && b.rear > 1 ? wide(v1, b.core, 'shmaterial', true) : '') +
    caption([12, m(0, low)[1] - 8], 'vně') +
    caption([SIZE.w - 12, m(0, low)[1] - 8], 'uvnitř', 'end')
  );
}

export function shadingPicture(d: ShadingDetail): string {
  const { box: b } = d;
  const low = Math.min(b.bottom, d.head) - BELOW;
  const high = Math.max(b.top, d.head) + ABOVE;
  const s = Math.min((SIZE.h - 34) / (high - low), (SIZE.w - 120) / (b.core + CORE));
  const ox = (SIZE.w - (b.core + CORE) * s) / 2;
  const m: Mapper = (v, z) => [ox + v * s, SIZE.h - 6 - (z - low) * s];
  const scene: Scene = { d, m, low, high };
  const id = uid();
  const frame = rect('m', m(d.frame[0], low), m(d.frame[1], d.head));
  const body = hatches(id) + wall(scene, id) + frame + box(scene) + dims(scene);
  return picture(SIZE.w, SIZE.h, body, { label: 'Řez kastlíkem stínění' });
}
