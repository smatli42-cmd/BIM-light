// Svislý řez s kótami; výška se přeruší (parapetní zdivo, sklo), aby detail zůstal velký. Dlaždice voleb
// ukazují jen parapet, nadpraží nebo práh.
import type { WindowType } from '@bim-light/core';
import { caption, clipped, hatches, picture, uid, type Mapper } from './base.ts';
import { grow, PREVIEW, type ViewSize } from './elev.ts';
import { lintelHeight } from './parts.ts';
import { sectionDims } from './section-dims.ts';
import { sectionScene, waveLine } from './section-scene.ts';
import { wallDepths, type WallDepths } from './wall-edge.ts';
import { esc } from '../kit/svg-html.ts';

type Span = readonly [number, number];

/** Pás řezu: výšky z..z a kde na obrázku leží. */
interface Band {
  readonly z: Span;
  readonly top: number;
  readonly base: number;
  readonly m: Mapper;
}

export interface SectionFrame {
  readonly t: WindowType;
  readonly d: WallDepths;
  /** Svislá poloha výšky (px), i když leží v přerušení. */
  readonly y: (z: number) => number;
  readonly x: (d: number) => number;
  /** Levý a pravý okraj kresby (mm) a svislé meze (px). */
  readonly side: Span;
  readonly edge: Span;
}

const GAP = 15;

/** Výšky, které řez ukáže. */
function spans(t: WindowType): Span[] {
  const [z0, z1] = [t.sill, t.sill + t.height];
  const low = t.railing > 0 ? t.railing + 130 : t.kind === 'door' ? 330 : 360;
  const head: Span = [z1 - 330, z1 + lintelHeight(t) + 130];
  const list: Span[] = z0 >= 600 ? [[-170, 150], [z0 - 250, z0 + low], head] : [[-170, z0 + low], head];
  // Nízké okno: pásy, které by se překryly, splynou.
  return list.reduce<Span[]>((out, s) => {
    const last = out[out.length - 1];
    if (last && s[0] <= last[1]) return [...out.slice(0, -1), [last[0], Math.max(last[1], s[1])]];
    return [...out, s];
  }, []);
}

function bandsOf(list: readonly Span[], s: number, x: (d: number) => number, bottom: number): Band[] {
  let y = bottom;
  return list.map((z) => {
    const base = y;
    const top = base - (z[1] - z[0]) * s;
    y = top - GAP;
    return { z, top, base, m: (d, v) => [x(d), base - (v - z[0]) * s] };
  });
}

/** Svislá poloha výšky; mimo pásy se drží nejbližšího. */
function heightOf(bands: readonly Band[]): (z: number) => number {
  const far = (b: Band, z: number) => Math.max(b.z[0] - z, z - b.z[1], 0);
  return (z) => {
    const b = bands.reduce((best, q) => (far(q, z) < far(best, z) ? q : best));
    return b.m(0, Math.min(b.z[1], Math.max(b.z[0], z)))[1];
  };
}

export function section(t: WindowType, size: ViewSize = PREVIEW): string {
  const { w, h } = size;
  const d = wallDepths(t);
  const list = spans(t);
  const gaps = GAP * (list.length - 1);
  const total = list.reduce((a, b) => a + b[1] - b[0], 0);
  const side: Span = [
    -(t.sills.outer.on && d.exterior ? t.sills.outer.overhang : 0) - 150,
    d.total + (t.sills.inner.on ? t.sills.inner.overhang : 0) + 240,
  ];
  const width = side[1] - side[0];
  const s = Math.min(0.38 * grow(size), (h - 42 - gaps) / total, (w - 150) / width);
  const ox = (w - width * s) / 2 - side[0] * s - 12;
  const x = (v: number) => ox + v * s;
  const bands = bandsOf(list, s, x, 22 + (h - 42 - gaps + total * s) / 2 + gaps);
  const id = uid();
  let g = hatches(id);
  bands.forEach((b, i) => {
    g += clipped(`${id}k${i}`, [0, b.top], [w, b.base], sectionScene({ t, d, m: b.m, id }));
  });
  const [xa, xb] = [x(side[0]) + 8, x(side[1]) - 8];
  bands.slice(1).forEach((b, i) => {
    const below = bands[i] as Band;
    g += `<path class="brl" d="${waveLine(xa, xb, below.top)}${waveLine(xa, xb, b.base)}"/>`;
  });
  const edge: Span = [bands[bands.length - 1]?.top ?? 0, bands[0]?.base ?? h];
  g += sectionDims({ t, d, y: heightOf(bands), x, side, edge });
  g += caption([x(side[0]) + 2, 13], 'vně') + caption([x(side[1]) - 2, 13], 'uvnitř', 'end');
  return picture(w, h, g, { label: `${esc(t.name)} – svislý řez` });
}

export type SectionZone = 'sill' | 'head' | 'floor';

/** Dlaždice volby: výřez parapetu, nadpraží nebo prahu bez kót. */
export function sectionTile(t: WindowType, zone: SectionZone, w: number, h: number): string {
  const d = wallDepths(t);
  const [z0, z1] = [t.sill, t.sill + t.height];
  const z: Span = {
    sill: [z0 - 230, z0 + 330],
    head: [z1 - 300, z1 + lintelHeight(t) + 100],
    floor: [-150, 300],
  }[zone] as [number, number];
  const outer = t.sills.outer.on && d.exterior ? t.sills.outer.overhang : 0;
  const side: Span = [-outer - 45, d.total + (t.sills.inner.on ? t.sills.inner.overhang : 0) + 80];
  const s = Math.min(0.38, (h - 6) / (z[1] - z[0]), (w - 8) / (side[1] - side[0]));
  const ox = (w - (side[1] - side[0]) * s) / 2 - side[0] * s;
  const base = 3 + (h - 6 + (z[1] - z[0]) * s) / 2;
  const id = uid();
  const m: Mapper = (a, b) => [ox + a * s, base - (b - z[0]) * s];
  const body = sectionScene({ t, d, m, id });
  const clip = clipped(`${id}k`, [0, base - (z[1] - z[0]) * s], [w, base], body);
  return picture(w, h, hatches(id) + clip, { cls: 'sm' });
}
