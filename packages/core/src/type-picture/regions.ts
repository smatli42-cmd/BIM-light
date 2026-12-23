// Výřezy obrázků voleb typu (požadavek uživatele 2026-12-09): kde na vzorovém schodišti je to, co volba mění –
// nástup, výstup, rameno, pár stupňů, podesta (řez v ose), příčný řez ramenem, půdorys.
// Řez v ose a příčný řez jsou čáry v půdorysu; výřez je obdélník ve výkresu řezu (u po čáře, z = výška).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { boxOf, grow, stairPoints } from '../stair/context.ts';
import { stairGeometry, type StairGeometry } from '../stair/geometry.ts';
import type { Stair } from '../stair/types.ts';
import { sampleStair } from './sample.ts';

/** Výřez obrázku: řez v ose ramen, příčný řez, půdorys. */
export type PictureRegion =
  'whole' | 'flight' | 'steps' | 'foot' | 'head' | 'landing' | 'cross' | 'plan' | 'spindle';

export const PICTURE_REGIONS: readonly PictureRegion[] = [
  'whole',
  'flight',
  'steps',
  'foot',
  'head',
  'landing',
  'cross',
  'plan',
  'spindle',
];

export interface Box {
  readonly min: Vec2;
  readonly max: Vec2;
}

export interface RegionFrame {
  readonly kind: 'section' | 'plan';
  /** Čára řezu v půdorysu a směr pohledu (jen řez). */
  readonly line?: { readonly start: Vec2; readonly end: Vec2; readonly direction: 'left' | 'right' };
  /** Hloubka pohledu za rovinou řezu (mm); null = celý vzor. Příčný řez jen kousek – stupně dál by překážely. */
  readonly depth?: number | null;
  /** Výřez v souřadnicích výkresu (u, z u řezu; x, y u půdorysu). */
  readonly box: Box;
  /** Zábradlí v obrázku (jinak se z kopie vzoru vypustí – obrázek schodiště je čistší). */
  readonly railing: boolean;
}

const box = (x0: number, y0: number, x1: number, y1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1) },
});

/** Okraj kolem vzoru, odkud vede čára řezu (mm). */
const REACH = 3000;

interface Ctx {
  readonly g: StairGeometry;
  readonly s: Stair;
  /** Osa ramen (y) a začátek a konec schodiště (x) – vzor stoupá ve směru +x. */
  readonly y: number;
  readonly x0: number;
  readonly x1: number;
  readonly h: number;
  readonly b: number;
}

function ctxOf(m: Model): Ctx | string {
  const s = sampleStair(m);
  const g = stairGeometry(m, s);
  if (typeof g === 'string') return g;
  const xs = g.skeleton.flights.flatMap((f) => f.walk.map((p) => p.x));
  const y = g.skeleton.flights[0]?.walk[0]?.y ?? 0;
  return { g, s, y, x0: Math.min(...xs), x1: Math.max(...xs), h: g.steps.riser, b: g.steps.tread };
}

/** Řez v ose ramen s pohledem doleva (u roste od začátku čáry). */
function axis(c: Ctx, b: Box): RegionFrame {
  const y = c.y;
  const start = { x: c.x0 - REACH, y };
  const end = { x: c.x1 + REACH, y };
  const shift = (p: Vec2) => ({ x: p.x - start.x, y: p.y });
  return {
    kind: 'section',
    line: { start, end, direction: 'left' },
    box: { min: shift(b.min), max: shift(b.max) },
    railing: false,
  };
}

/** Příčný řez v místě x (pohled ve směru výstupu); u = (y + REACH) − y bodu. */
function cross(c: Ctx, x: number, z: number): RegionFrame {
  const half = c.s.width / 2;
  const start = { x, y: c.y + half + REACH };
  const end = { x, y: c.y - half - REACH };
  const u = (yy: number) => start.y - yy;
  return {
    kind: 'section',
    line: { start, end, direction: 'left' },
    box: box(u(c.y + half + 450), z - 650, u(c.y - half - 450), z + 450),
    depth: 150,
    railing: false,
  };
}

/** Výška nášlapu stupně nad ±0 v místě x na prvním rameni (vzor: přímé rameno). */
const zAt = (c: Ctx, x: number) => c.g.bottom + Math.max(0, ((x - c.x0) / c.b) * c.h);

/** Rámec výřezu pro kopii vzoru; chyba = text (schodiště nejde spočítat). */
export function regionFrame(m: Model, region: PictureRegion): RegionFrame | string {
  const c = ctxOf(m);
  if (typeof c === 'string') return c;
  const { g, x0, x1, h, b } = c;
  const top = g.top;
  const land = g.skeleton.flights[0]?.walk.at(-1)?.x ?? (x0 + x1) / 2;
  switch (region) {
    case 'whole':
      return axis(c, box(x0 - 700, g.bottom - 550, x1 + 700, top + 450));
    case 'flight':
      return axis(c, box(x0 + 1.5 * b, zAt(c, x0 + 1.5 * b) - 650, x0 + 6 * b, zAt(c, x0 + 6 * b) + 250));
    case 'steps':
      return axis(c, box(x0 + 2.2 * b, zAt(c, x0 + 2.2 * b) - 450, x0 + 4.4 * b, zAt(c, x0 + 4.4 * b) + 150));
    case 'foot':
      return axis(c, box(x0 - 800, g.bottom - 550, x0 + 3 * b, g.bottom + 3 * h + 250));
    case 'head':
      return axis(c, box(x1 - 3 * b, top - 3 * h - 650, x1 + 800, top + 450));
    case 'landing':
      return axis(c, box(land - 2 * b, zAt(c, land) - 900, land + 1600, zAt(c, land) + 2 * h + 300));
    case 'cross': {
      const x = x0 + 3.5 * b;
      return cross(c, x, zAt(c, x));
    }
    case 'plan': {
      // Přímé schodiště: první rameno s rovinou řezu a podesta; oblouk: celé schodiště.
      const around = boxOf(stairPoints(c.s));
      if (!around) return 'Schodiště nemá stopu';
      const next = g.skeleton.flights[1]?.walk[0]?.x;
      const cut =
        next !== undefined && !g.skeleton.flights[0]?.arc ? { ...around.max, x: next + b } : around.max;
      return { kind: 'plan', box: grow({ min: around.min, max: cut }, 400), railing: true };
    }
    case 'spindle':
      return spindle(c);
  }
}

/** Řez středem vřetena (vřetenové schodiště, díl Prut); u = x − (střed − REACH). */
function spindle(c: Ctx): RegionFrame | string {
  const arc = c.g.skeleton.flights[0]?.arc;
  if (!arc) return 'Vzor nemá rameno po oblouku';
  const o = arc.center;
  const start = { x: o.x - arc.outer - REACH, y: o.y };
  const end = { x: o.x + arc.outer + REACH, y: o.y };
  const u = (x: number) => x - start.x;
  return {
    kind: 'section',
    line: { start, end, direction: 'left' },
    box: box(u(o.x - arc.outer - 300), c.g.bottom - 400, u(o.x + arc.outer + 300), c.g.top + 1300),
    railing: false,
  };
}
