// Rámec pohledu (navrh-pdf-podklad 4.4, PM2): měřítko, počátek na papíře, natočení a umístění do podlaží.
// AI ho zvolí a předává dotazům – odpověď je pak ve skutečných mm a souřadnicích pohledu nebo podlaží.
// Bod: skutečný = otočit((papír − origin) · scale, rotation) + at. Filtry dotazu zůstávají v mm papíru.
import type { Vec2 } from '../geometry/vec.ts';
import type { RefItem } from './types.ts';

export interface RefFrame {
  /** Měřítko: 25 = 1:25 (1 mm papíru = 25 mm skutečnosti). */
  readonly scale: number;
  /** Bod na papíře (mm), který je počátkem pohledu; výchozí [0, 0] papíru. */
  readonly origin?: Vec2;
  /** Natočení ve stupních proti směru hodin (u půdorysu do podlaží). */
  readonly rotation?: number;
  /** Kam počátek padne (mm podlaží nebo pohledu). */
  readonly at?: Vec2;
}

const finite = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
const isVec = (v: unknown) => finite((v as Vec2 | undefined)?.x) && finite((v as Vec2 | undefined)?.y);

/** Chyba tvaru rámce (text s nápovědou); null = rámec je v pořádku. */
export function frameError(f: unknown): string | null {
  const o = (f ?? {}) as Record<string, unknown>;
  if (!finite(o['scale']) || (o['scale'] as number) <= 0)
    return 'frame.scale musí být kladné číslo (25 = 1:25).';
  for (const k of ['origin', 'at'])
    if (o[k] !== undefined && !isVec(o[k])) return `frame.${k} musí být bod {x, y} v mm.`;
  if (o['rotation'] !== undefined && !finite(o['rotation']))
    return 'frame.rotation musí být číslo ve stupních.';
  return null;
}

/** Bod papíru v rámci. */
export function framePoint(f: RefFrame, p: Vec2): Vec2 {
  const o = f.origin ?? { x: 0, y: 0 };
  const t = ((f.rotation ?? 0) * Math.PI) / 180;
  const x = (p.x - o.x) * f.scale;
  const y = (p.y - o.y) * f.scale;
  const at = f.at ?? { x: 0, y: 0 };
  return { x: at.x + x * Math.cos(t) - y * Math.sin(t), y: at.y + x * Math.sin(t) + y * Math.cos(t) };
}

/** Opak framePoint: skutečný bod zpět na papír (překryv modelu na výřez PDF, PK2-1). */
export function framePaper(f: RefFrame, p: Vec2): Vec2 {
  const at = f.at ?? { x: 0, y: 0 };
  const o = f.origin ?? { x: 0, y: 0 };
  const t = (-(f.rotation ?? 0) * Math.PI) / 180;
  const x = p.x - at.x;
  const y = p.y - at.y;
  return {
    x: o.x + (x * Math.cos(t) - y * Math.sin(t)) / f.scale,
    y: o.y + (x * Math.sin(t) + y * Math.cos(t)) / f.scale,
  };
}

/** Položka v rámci: body otočené a zvětšené, poloměry a výšky textu krát měřítko, úhly + natočení. */
export function frameItem(f: RefFrame, it: RefItem): RefItem {
  const P = (p: Vec2) => framePoint(f, p);
  const rot = f.rotation ?? 0;
  switch (it.kind) {
    case 'line':
      return { ...it, a: P(it.a), b: P(it.b) };
    case 'arc':
      return { ...it, c: P(it.c), r: it.r * f.scale, a: P(it.a), b: P(it.b) };
    case 'circle':
      return { ...it, c: P(it.c), r: it.r * f.scale };
    case 'polyline':
    case 'fill':
      return { ...it, points: it.points.map(P) };
    case 'curve':
      return { ...it, a: P(it.a), c1: P(it.c1), c2: P(it.c2), b: P(it.b) };
    case 'text':
      return {
        ...it,
        at: P(it.at),
        angle: it.angle + rot,
        height: it.height * f.scale,
        textWidth: it.textWidth * f.scale,
      };
  }
}
