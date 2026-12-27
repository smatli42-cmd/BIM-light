// Geometrie skříně: lokální soustava (počátek, osa x po čele, osa y dozadu = levá normála osy x) a kvádr
// dílce v lokálních souřadnicích. Ostatní soubory (kresba, 3D, dotazy) počítají jen odsud.
import { add, leftNormal, mul, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Board, Cabinet } from './types.ts';

/** Kvádr v lokální soustavě skříně: roh s nejmenšími souřadnicemi a rozměry po osách x, y, z. */
export interface LocalBox {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly dx: number;
  readonly dy: number;
  readonly dz: number;
}

/** Kvádr dílce podle natočení (types.ts, BoardOrientation). */
export function boardBox(b: Board): LocalBox {
  const { x, y, z, length: l, width: w, thickness: t } = b;
  if (b.orientation === 'front') return { x, y, z, dx: l, dy: t, dz: w };
  if (b.orientation === 'side') return { x, y, z, dx: t, dy: l, dz: w };
  return { x, y, z, dx: l, dy: w, dz: t };
}

/** Rozměry dílce zpět z kvádru (pro změnu velikosti a přesun dílce). */
export function boardFromBox(b: Board, k: LocalBox): Board {
  const base = { ...b, x: k.x, y: k.y, z: k.z };
  if (b.orientation === 'front') return { ...base, length: k.dx, thickness: k.dy, width: k.dz };
  if (b.orientation === 'side') return { ...base, thickness: k.dx, length: k.dy, width: k.dz };
  return { ...base, length: k.dx, width: k.dy, thickness: k.dz };
}

/** Obálka všech dílců (rozměry skříně); prázdná skříň = nulový kvádr v počátku. Stůl (A4) = deska × výška. */
export function cabinetBox(c: Cabinet, boards: readonly Board[] = c.boards): LocalBox {
  if (c.kind === 'table' && c.table && boards === c.boards)
    return { x: 0, y: 0, z: 0, dx: c.table.width, dy: c.table.depth, dz: c.table.height };
  // Místo pro spotřebič (bay.ts): čelo a sokl jsou jen přední kraj, místo patří celé.
  if (c.corpus?.bay && boards === c.boards)
    return { x: 0, y: 0, z: 0, dx: c.corpus.width, dy: c.corpus.depth, dz: c.corpus.height };
  if (!boards.length) return { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0 };
  const bs = boards.map(boardBox);
  const lo = (f: (k: LocalBox) => number) => Math.min(...bs.map(f));
  const hi = (f: (k: LocalBox) => number) => Math.max(...bs.map(f));
  const x = lo((k) => k.x);
  const y = lo((k) => k.y);
  const z = lo((k) => k.z);
  return {
    x,
    y,
    z,
    dx: hi((k) => k.x + k.dx) - x,
    dy: hi((k) => k.y + k.dy) - y,
    dz: hi((k) => k.z + k.dz) - z,
  };
}

/** Lokální soustava skříně v půdorysu. */
export interface CabinetFrame {
  readonly origin: Vec2;
  /** Osa x (šířka, po čele doprava). */
  readonly ex: Vec2;
  /** Osa y (hloubka, dozadu). */
  readonly ey: Vec2;
  /** Výška spodku skříně nad ±0 (podlaží + odsazení). */
  readonly z0: number;
}

export function cabinetFrame(model: Model, c: Cabinet): CabinetFrame {
  const a = (c.angle * Math.PI) / 180;
  const ex = { x: Math.cos(a), y: Math.sin(a) };
  const z0 = (model.storeys[c.storeyId]?.elevation ?? 0) + c.elevation;
  return { origin: c.position, ex, ey: leftNormal(ex), z0 };
}

/** Bod lokální soustavy (x, y) v půdorysu. */
export const toPlan = (f: CabinetFrame, x: number, y: number): Vec2 =>
  add(add(f.origin, mul(f.ex, x)), mul(f.ey, y));

/** Kvádr ze soustavy `from` v soustavě `to` (osy rovnoběžné); výška z zůstává od počátku `from`. */
export function boxIn(from: CabinetFrame, to: CabinetFrame, k: LocalBox): LocalBox {
  const p = toLocal(to, toPlan(from, k.x, k.y));
  const q = toLocal(to, toPlan(from, k.x + k.dx, k.y + k.dy));
  const [x, y] = [Math.min(p.x, q.x), Math.min(p.y, q.y)];
  return { ...k, x, y, dx: Math.abs(p.x - q.x), dy: Math.abs(p.y - q.y) };
}

/** Obrys kvádru v půdorysu (4 rohy proti směru hodin v lokální soustavě). */
export const boxOutline = (f: CabinetFrame, k: LocalBox): Vec2[] => [
  toPlan(f, k.x, k.y),
  toPlan(f, k.x + k.dx, k.y),
  toPlan(f, k.x + k.dx, k.y + k.dy),
  toPlan(f, k.x, k.y + k.dy),
];

/** Bod v půdorysu do lokální soustavy (x, y). */
export function toLocal(f: CabinetFrame, p: Vec2): Vec2 {
  const d = { x: p.x - f.origin.x, y: p.y - f.origin.y };
  return { x: d.x * f.ex.x + d.y * f.ex.y, y: d.x * f.ey.x + d.y * f.ey.y };
}
