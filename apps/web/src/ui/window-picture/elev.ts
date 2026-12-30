// Pohled na okno / dveře: miniatura do seznamu a dlaždic, velký náhled se stěnou (nebo krytinou), překladem,
// parapetem a kótami. Zvenku = zrcadlově, s vnějším parapetem a bez okenní kliky.
import type { WindowType } from '@bim-light/core';
import { line, poly } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { caption, mapped, picture, rect, type Mapper } from './base.ts';
import { elevationBody, type Level } from './elev-body.ts';
import { elevationDims } from './elev-dims.ts';
import { lintelHeight, picParts, seenOutside, sillSide } from './parts.ts';
import { esc } from '../kit/svg-html.ts';

/** Miniatura / dlaždice bez stěny a kót. */
export function miniature(t: WindowType, w = 34, h = 34, o: { pad?: number; lvl?: Level } = {}): string {
  const pad = o.pad ?? 3;
  const s = Math.min((w - 2 * pad) / t.width, (h - 2 * pad) / t.height);
  const [ox, oy] = [(w - t.width * s) / 2, (h + t.height * s) / 2];
  const lvl = o.lvl ?? (s * t.frame.width >= 2.6 ? 1 : 0);
  const body = elevationBody(t, (x, z) => [ox + x * s, oy - z * s], s, lvl, { bare: s < 0.045 });
  return picture(w, h, body.svg, { cls: lvl === 0 ? 'sm xs' : 'sm' });
}

/** Výška nosu vnějšího parapetu v pohledu (mm). */
export const OUTER_BOARD = 30;

export interface ViewSize {
  readonly w: number;
  readonly h: number;
}

/** Umístění pohledu: měřítko, převod a meze okolí v mm. */
export interface ElevFrame {
  readonly m: Mapper;
  readonly s: number;
  /** Okolí: x0..x1, z0..z1 (od spodku otvoru). */
  readonly wall: { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number };
  /** Kóty dílů nad a vedle celkových. */
  readonly cols: boolean;
  readonly rows: boolean;
}

export const PREVIEW: ViewSize = { w: 430, h: 340 };
/** Zvětšení pevných mezí měřítka s velikostí plochy. */
export const grow = ({ w, h }: ViewSize): number => Math.max(1, Math.min(w / PREVIEW.w, h / PREVIEW.h));

/** Umístění pohledu do plochy; `t` už tak, jak ho vidí pozorovatel. */
export function elevationFrame(t: WindowType, { w, h }: ViewSize): ElevFrame {
  const roof = !!t.roof;
  const splits = picParts(t).splits;
  const [cols, rows] = [splits.some((x) => x.dir === 'cols'), splits.some((x) => x.dir === 'rows')];
  const [ml, mr] = [roof ? 20 : 46, 40 + (rows ? 18 : 0)];
  const [mt, mb] = [24 + (cols ? 18 : 0), 14];
  const side = roof ? 260 : 330;
  const sill = roof ? 260 : Math.max(0, t.sill);
  const top = roof ? 260 : lintelHeight(t) + 170;
  const [fw, fh] = [t.width + 2 * side, t.height + sill + top];
  const s = Math.min((w - ml - mr) / fw, (h - mt - mb) / fh, 0.26 * grow({ w, h }));
  const ox = ml + (w - ml - mr - fw * s) / 2 + side * s;
  const oy = mt + (h - mt - mb - fh * s) / 2 + (t.height + top) * s;
  return {
    m: (x, z) => [ox + x * s, oy - z * s],
    s,
    wall: { x0: -side, x1: t.width + side, z0: -sill, z1: t.height + top },
    cols,
    rows,
  };
}

/** Krytina: řady tašek a lemování kolem rámu. */
function roofing(t: WindowType, { m, wall: b }: ElevFrame): string {
  let out = rect('kw rf', m(b.x0, b.z1), m(b.x1, b.z0));
  for (let z = b.z0 + 110; z < b.z1; z += 150) out += line('lw', m(b.x0, z), m(b.x1, z));
  if (!t.roof || t.roof.flashing === 'none') return out;
  const f = (t.roof.flashingWidth ?? 50) + 40;
  const edge: P2[] = [
    [-f, -f - 60],
    [t.width + f, -f - 60],
    [t.width + f, t.height + f],
    [-f, t.height + f],
  ];
  return out + poly('fls', mapped(edge, m), 'flash flw');
}

function wall(t: WindowType, { m, wall: b }: ElevFrame): string {
  const out = rect('kw', m(b.x0, b.z1), m(b.x1, b.z0));
  if (!t.lintel?.on) return out;
  const { bearing, height } = t.lintel;
  const top = m(-bearing, t.height + height);
  return out + rect('lin', top, m(t.width + bearing, t.height), 'lin linh linbear linmat');
}

/** Parapet, zábradlí, podlaha a práh. */
function fittings(t: WindowType, { m, s, wall: b }: ElevFrame, outside: boolean): string {
  let out = '';
  const board = (side: number, thick: number, k: string) =>
    rect('sl', m(-side, 0), m(t.width + side, -Math.max(thick, 4 / s)), k);
  if (outside && t.sills.outer.on) out += board(sillSide(t, 'outer'), OUTER_BOARD, 'sout soutside soutover');
  if (!outside && t.sills.inner.on)
    out += board(sillSide(t, 'inner'), t.sills.inner.thickness, 'sin sinside sinth sinover');
  const edge = t.joint + t.frame.width;
  if (t.railing > 0)
    for (const k of [1, 0.66, 0.33])
      out += line('rl', m(edge, t.railing * k), m(t.width - edge, t.railing * k), 'rail');
  out += line('gl', m(b.x0 - 90, b.z0), m(b.x1 + 90, b.z0));
  if (t.kind === 'door' && t.door.threshold > 0)
    out += rect('sl', m(0, t.door.threshold), m(t.width, 0), 'thr');
  return out;
}

/** Velký pohled s kótami; `focus` = pole, jehož dělení se kótuje (jinak první dělení typu). */
export function elevation(
  type: WindowType,
  size: ViewSize = PREVIEW,
  outside = false,
  focus: readonly number[] | null = null,
): string {
  const t = outside ? seenOutside(type) : type;
  const f = elevationFrame(t, size);
  let g = t.roof ? roofing(t, f) : wall(t, f);
  g += poly('hole', mapped(picParts(t).hole, f.m), 'joint');
  g += elevationBody(t, f.m, f.s, 2, { bare: outside && t.kind === 'window' }).svg;
  if (!t.roof) g += fittings(t, f, outside);
  const side = outside ? 'zvenku' : 'zevnitř';
  const text = t.roof ? `pohled kolmo na střechu, ${side}` : `pohled ${side}`;
  const cap = caption([size.w - 6, size.h - 8], text, 'end');
  return picture(size.w, size.h, g + elevationDims(t, f, outside, focus) + cap, {
    label: `${esc(t.name)} – pohled`,
  });
}
