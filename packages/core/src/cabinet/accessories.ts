// Doplňky stolu (atyp A4, navrh-atyp-nabytek-2 kap. 5 A4 bod 4, Rozhodl Code 10 – „zásuvky“ = blok zásuvek
// i zásuvka pod deskou): průchodka kabelů (kruhový výřez v desce), výklopný blok zásuvek (obdélníkový výřez
// a těleso bloku pod víkem v líci desky), zásuvka pod deskou na výsuvech a kabelový žlab pod deskou. Doplněk
// není dílec: nese bod v půdorysu stolu, tělesa se odvodí (pohled, řez, 3D) a ve výpisu je řádkem kování.
// Výřezy v desce mají id `acc-<id>` a počítají se při každé přestavbě (i u zamčené desky).
import type { Cutout } from '../cutout/types.ts';
import { boardBox, type LocalBox } from './frame.ts';
import { TABLE_TOP } from './table.ts';
import type { Board, Cabinet } from './types.ts';

export const ACCESSORY_KINDS = ['grommet', 'powerBlock', 'drawer', 'cableTray'] as const;
export type AccessoryKind = (typeof ACCESSORY_KINDS)[number];

export interface TableAccessory {
  /** Id doplňku ve stole (o1, o2…). */
  readonly id: string;
  readonly kind: AccessoryKind;
  /** Střed doplňku v půdorysu stolu (lokální x, y). */
  readonly x: number;
  readonly y: number;
  /** Průchodka: průměr (60 nebo 80). */
  readonly diameter?: number;
  /** Rozměr po šířce stolu (blok, zásuvka, žlab). */
  readonly width?: number;
  /** Rozměr do hloubky stolu. */
  readonly depth?: number;
  /** Výška tělesa pod deskou. */
  readonly height?: number;
}

/** Výchozí rozměry (Rozhodl Code A4): průchodka ø 60, blok 3× 230 V + 2× USB, zásuvka 500 × 400. */
export const ACCESSORY_DEFAULTS: Readonly<
  Record<AccessoryKind, { diameter: number; width: number; depth: number; height: number }>
> = {
  grommet: { diameter: 60, width: 60, depth: 60, height: 0 },
  powerBlock: { diameter: 0, width: 420, depth: 130, height: 100 },
  drawer: { diameter: 0, width: 500, depth: 400, height: 90 },
  cableTray: { diameter: 0, width: 800, depth: 130, height: 100 },
};

export const ACCESSORY_NAMES: Readonly<Record<AccessoryKind, string>> = {
  grommet: 'průchodka kabelů',
  powerBlock: 'výklopný blok zásuvek 3× 230 V + 2× USB',
  drawer: 'zásuvka pod deskou',
  cableTray: 'kabelový žlab',
};

export const ACCESSORY_PREFIX = 'acc:';
export const ACCESSORY_CUTOUT = 'acc-';
export const isAccessoryId = (id: string) => id.startsWith(ACCESSORY_PREFIX);

/** Rozměry doplňku se zadanými hodnotami nebo výchozími. */
export function accessorySize(a: TableAccessory) {
  const d = ACCESSORY_DEFAULTS[a.kind];
  const diameter = a.diameter ?? d.diameter;
  const round = a.kind === 'grommet';
  return {
    diameter,
    width: round ? diameter : (a.width ?? d.width),
    depth: round ? diameter : (a.depth ?? d.depth),
    height: a.height ?? d.height,
  };
}

export const tableTop = (c: Pick<Cabinet, 'boards'>): Board | undefined =>
  c.boards.find((b) => b.gen === TABLE_TOP);

/** Výřez doplňku v rovině desky (u, v od rohu desky); zásuvka a žlab výřez nemají. */
function cutoutOf(top: Board, a: TableAccessory): Cutout | null {
  if (a.kind !== 'grommet' && a.kind !== 'powerBlock') return null;
  const s = accessorySize(a);
  return {
    id: `${ACCESSORY_CUTOUT}${a.id}`,
    shape: a.kind === 'grommet' ? 'circle' : 'rect',
    x: a.x - top.x,
    y: a.y - top.y,
    width: s.width,
    depth: s.depth,
    radius: a.kind === 'powerBlock' ? 5 : 0,
    angle: 0,
  };
}

/** Deska s výřezy doplňků (ruční výřezy zůstanou, výřezy doplňků se počítají znovu). */
export function withAccessoryCutouts(top: Board, list: readonly TableAccessory[]): Board {
  const own = (top.cutouts ?? []).filter((x) => !x.id.startsWith(ACCESSORY_CUTOUT));
  const made = list.flatMap((a) => cutoutOf(top, a) ?? []);
  const { cutouts: _c, ...rest } = top;
  const all = [...own, ...made];
  return all.length ? { ...rest, cutouts: all } : rest;
}

/** Těleso doplňku pod deskou (průchodka žádné – je jen výřez). */
export function accessoryBox(c: Pick<Cabinet, 'boards'>, a: TableAccessory): LocalBox | null {
  const top = tableTop(c);
  if (!top || a.kind === 'grommet') return null;
  const k = boardBox(top);
  const s = accessorySize(a);
  // Blok zásuvek: víko v líci desky, tělo pod ní; zásuvka a žlab visí pod spodním lícem desky.
  const z = a.kind === 'powerBlock' ? k.z + k.dz - s.height : k.z - s.height;
  return { x: a.x - s.width / 2, y: a.y - s.depth / 2, z, dx: s.width, dy: s.depth, dz: s.height };
}

/** Doplněk leží celý na desce (obdélník, u kulaté desky v kruhu). */
export function accessoryFits(top: Board, a: TableAccessory, round: boolean): boolean {
  const s = accessorySize(a);
  const [hw, hd] = [s.width / 2, s.depth / 2];
  if (round) {
    const r = top.length / 2;
    const [cx, cy] = [top.x + r, top.y + r];
    return Math.hypot(Math.abs(a.x - cx) + hw, Math.abs(a.y - cy) + hd) <= r + 0.5;
  }
  return (
    a.x - hw >= top.x - 0.5 &&
    a.x + hw <= top.x + top.length + 0.5 &&
    a.y - hd >= top.y - 0.5 &&
    a.y + hd <= top.y + top.width + 0.5
  );
}

/** První doplněk, který na desce stolu `c` nevyjde (po změně stolu), nebo undefined. */
export function accessoryOutside(c: Cabinet): TableAccessory | undefined {
  const top = tableTop(c);
  if (!top) return undefined;
  return (c.accessories ?? []).find((a) => !accessoryFits(top, a, c.table?.shape === 'round'));
}

/** Řádky kování za doplňky (stejný druh a rozměr sečtený). */
export function accessoryRows(c: Pick<Cabinet, 'accessories'>) {
  const rows = new Map<string, { name: string; kind: AccessoryKind; length: number; count: number }>();
  for (const a of c.accessories ?? []) {
    const s = accessorySize(a);
    const size = a.kind === 'grommet' ? `ø ${s.diameter}` : `${s.width} × ${s.depth}`;
    const name = `${ACCESSORY_NAMES[a.kind][0]?.toUpperCase()}${ACCESSORY_NAMES[a.kind].slice(1)} ${size} mm`;
    const key = `${a.kind}|${size}`;
    rows.set(key, { name, kind: a.kind, length: s.width, count: (rows.get(key)?.count ?? 0) + 1 });
  }
  return [...rows.values()];
}

/** Další volné id doplňku (o1, o2…). */
export const nextAccessoryId = (list: readonly Pick<TableAccessory, 'id'>[] = []) =>
  `o${Math.max(0, ...list.map((a) => Number(a.id.replace(/^o/, '')) || 0)) + 1}`;
