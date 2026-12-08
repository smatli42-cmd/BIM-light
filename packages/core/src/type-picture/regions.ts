// Výřezy obrázků voleb typu (požadavek uživatele 2026-12-09): kde na vzorovém schodišti je to, co volba mění –
// nástup, výstup, rameno, pár stupňů, podesta (řez v ose), příčný řez ramenem, půdorys, pohled na zábradlí.
// Řez v ose a příčný řez jsou čáry v půdorysu; výřez je obdélník ve výkresu řezu (u po čáře, z = výška).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { railingGeometry } from '../railing/geometry.ts';
import { boxOf, grow, stairPoints } from '../stair/context.ts';
import { stairGeometry, type StairGeometry } from '../stair/geometry.ts';
import type { Stair } from '../stair/types.ts';
import { sampleStair } from './sample.ts';

/** Výřez obrázku: řez v ose ramen, příčný řez, půdorys. */
export type PictureRegion =
  | 'whole'
  | 'flight'
  | 'steps'
  | 'foot'
  | 'head'
  | 'landing'
  | 'cross'
  | 'plan'
  | 'elevation'
  | 'elevation-head'
  | 'rail-cross'
  | 'rail'
  | 'post-foot'
  | 'spindle';

export const PICTURE_REGIONS: readonly PictureRegion[] = [
  'whole',
  'flight',
  'steps',
  'foot',
  'head',
  'landing',
  'cross',
  'plan',
  'elevation',
  'elevation-head',
  'rail-cross',
  'rail',
  'post-foot',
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

/**
 * Řez v ose ramen s pohledem doleva (u roste od začátku čáry); u pohledu na zábradlí vede čára před zábradlím
 * vzoru (vpravo od ramene), takže nic neprořízne a zábradlí i schodiště jsou v pohledu.
 */
function axis(c: Ctx, b: Box, railing = false): RegionFrame {
  const y = railing ? c.y - c.s.width / 2 - 300 : c.y;
  const start = { x: c.x0 - REACH, y };
  const end = { x: c.x1 + REACH, y };
  const shift = (p: Vec2) => ({ x: p.x - start.x, y: p.y });
  return {
    kind: 'section',
    line: { start, end, direction: 'left' },
    box: { min: shift(b.min), max: shift(b.max) },
    railing,
  };
}

/** Příčný řez v místě x (pohled ve směru výstupu); u = (y + REACH) − y bodu. */
function cross(c: Ctx, x: number, z: number, railing: boolean): RegionFrame {
  const half = c.s.width / 2;
  const start = { x, y: c.y + half + REACH };
  const end = { x, y: c.y - half - REACH };
  const u = (yy: number) => start.y - yy;
  return {
    kind: 'section',
    line: { start, end, direction: 'left' },
    box: box(u(c.y + half + 450), z - 650, u(c.y - half - 450), z + (railing ? 1350 : 450)),
    depth: 150,
    railing,
  };
}

/** Výška nášlapu stupně nad ±0 v místě x na prvním rameni (vzor: přímé rameno). */
const zAt = (c: Ctx, x: number) => c.g.bottom + Math.max(0, ((x - c.x0) / c.b) * c.h);

/** První sloupek zábradlí za nástupem (příčný řez zábradlím jím prochází): x, y, spodek a vršek. */
function firstPost(m: Model, c: Ctx) {
  const r = Object.values(m.railings ?? {})[0];
  const g = r && railingGeometry(m, r);
  const posts = g && typeof g !== 'string' ? g.parts.bars.filter((x) => x.kind === 'post') : [];
  const p = posts.find((x) => x.a.x > c.x0 + c.b);
  const x = p?.a.x ?? c.x0 + 2.5 * c.b;
  const z0 = p ? Math.min(p.a.z, p.b.z) : zAt(c, x);
  return { x, y: p?.a.y ?? c.y - c.s.width / 2, z0, z1: p ? Math.max(p.a.z, p.b.z) : z0 + 1000 };
}

/** Příčný řez sloupkem s výřezem jen kolem zábradlí (madlo, nebo pata sloupku). */
function railDetail(m: Model, c: Ctx, at: 'rail' | 'foot'): RegionFrame {
  const p = firstPost(m, c);
  const f = cross(c, p.x, zAt(c, p.x), true);
  const u = (f.line?.start.y ?? 0) - p.y;
  const z = at === 'rail' ? p.z1 : p.z0;
  const b = at === 'rail' ? box(u - 300, z - 250, u + 300, z + 150) : box(u - 500, z - 450, u + 350, z + 300);
  return { ...f, box: b };
}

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
      return cross(c, x, zAt(c, x), false);
    }
    case 'rail-cross': {
      const x = firstPost(m, c).x;
      return cross(c, x, zAt(c, x), true);
    }
    case 'rail':
      return railDetail(m, c, 'rail');
    case 'post-foot':
      return railDetail(m, c, 'foot');
    case 'elevation':
      return axis(c, box(x0 - 900, g.bottom - 250, x0 + 4 * b, g.bottom + 4 * h + 1250), true);
    case 'elevation-head':
      return axis(c, box(x1 - 4 * b, top - 4 * h - 250, x1 + 900, top + 1250), true);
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
