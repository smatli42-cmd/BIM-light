// Předlohy nového podhledu (maketa podhledů, stav #novy): úrovně a hrany s polohou vůči stěnám, takže sednou do každé
// místnosti. Vestavěných je pět, vlastní vznikne z hotového podhledu (`presetOf`). Zakládá je ceiling.create.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { edgeRows, wallRows } from './edge-rows.ts';
import { CEILING_EDGE_KINDS, CEILING_WALL_KINDS, type AnyEdgeKind } from './edge-types.ts';
import { boxOf, levelGaps, type LevelBox } from './level-box.ts';
import { center, tablesUnder } from './level-snap.ts';
import { ringBox } from './edge-carry.ts';
import type { CeilingSolved } from './solve.ts';
import { BASE_LEVEL, CEILING_LEVEL_KINDS, FREE_EDGE, type CeilingLevelKind } from './types.ts';

/** Odstupy od stěn (mm); nulový odstup drží úroveň u stěny, dva nulové ji roztáhnou přes celou místnost. */
export type PresetGaps = Readonly<Record<'left' | 'right' | 'top' | 'bottom', number>>;

export interface PresetLevel {
  readonly kind: CeilingLevelKind;
  readonly name?: string;
  /** O kolik je níž než zadaná výška podhledu (mm); záporné = výš. */
  readonly lower: number;
  /** Světlá výška, pokud pod zadanou výškou vychází (Nad linkou 2 400 mm). */
  readonly clear?: number;
  /** Šířka pásu po obvodu. */
  readonly band?: number;
  readonly size?: { readonly width: number; readonly depth: number };
  readonly gaps?: PresetGaps;
  /** Leží nad stolem, když v místnosti je. */
  readonly table?: boolean;
  /** Tvar v jednotkovém čtverci opsaného obdélníku; chybí = obdélník. */
  readonly ring?: { readonly points: readonly Vec2[]; readonly bulges?: readonly number[] };
  readonly radius?: number;
}

/** Hrana mezi úrovněmi podle pořadí v `levels`; −1 = základní úroveň, −2 = volný okraj. */
export interface PresetEdge {
  readonly a: number;
  readonly b: number;
  readonly edge: AnyEdgeKind;
}

export interface CeilingPreset {
  readonly name: string;
  /** O kolik je základní úroveň níž než zadaná výška (zvýšený střed: zadaná výška patří středu). */
  readonly lower: number;
  readonly levels: readonly PresetLevel[];
  readonly edges: readonly PresetEdge[];
  /** Ukončení u všech stěn a zvlášť u stěn s okny. */
  readonly walls?: AnyEdgeKind;
  readonly windows?: AnyEdgeKind;
}

export const CEILING_PRESET_KEYS = ['flat', 'band', 'raise', 'drop', 'island'] as const;
export type CeilingPresetKey = (typeof CEILING_PRESET_KEYS)[number];

/** Strana hrany, která není v `levels`: základní úroveň a volný okraj. */
const BASE = -1;
const FREE = -2;

const LED: readonly PresetEdge[] = [{ a: 0, b: BASE, edge: 'led' }];
const inset = (v: number): PresetGaps => ({ left: v, right: v, top: v, bottom: v });

/** Vestavěné předlohy s mírami z makety. */
export const CEILING_PRESETS: Readonly<Record<CeilingPresetKey, CeilingPreset>> = {
  flat: { name: 'Rovný', lower: 0, levels: [], edges: [] },
  band: { name: 'Pás s LED', lower: 0, levels: [{ kind: 'band', lower: 150, band: 500 }], edges: LED },
  raise: {
    name: 'Zvýšený střed',
    lower: 150,
    levels: [{ kind: 'raise', lower: 0, gaps: inset(900) }],
    edges: LED,
  },
  drop: {
    name: 'Nad linkou',
    lower: 0,
    levels: [
      {
        ...{ kind: 'drop', name: 'Nad linkou', lower: 200, clear: 2400 },
        size: { width: 3600, depth: 1500 },
        gaps: { left: 0, right: 1, top: 0, bottom: 1 },
      },
    ],
    edges: [],
  },
  island: {
    name: 'Ostrůvek',
    lower: 0,
    levels: [{ kind: 'island', lower: 200, size: { width: 1800, depth: 900 }, table: true }],
    edges: [],
  },
};

/** Rozsah úrovně v jedné ose: u stěny, roztažená, na ose, nebo s odstupem od bližší stěny. */
function span(lo: number, hi: number, size: number | undefined, a: number, b: number): [number, number] {
  const room = hi - lo;
  if (size === undefined) {
    // Bez velikosti drží odstup od obou stěn, v malé místnosti nejvýš čtvrtinu.
    const [p, q] = [Math.min(a, room / 4), Math.min(b, room / 4)];
    return [lo + p, hi - q];
  }
  if (a < 1 && b < 1) return [lo, hi];
  const w = Math.min(size, room);
  if (a < 1) return [lo, lo + w];
  if (b < 1) return [hi - w, hi];
  if (Math.abs(a - b) < 1) return [(lo + hi - w) / 2, (lo + hi + w) / 2];
  const from = a < b ? lo + a : hi - b - w;
  const at = Math.min(hi - w, Math.max(lo, from));
  return [at, at + w];
}

/** Obrys úrovně předlohy v podhledu (mm); pás ho nemá. */
export function presetRing(
  m: Model,
  s: CeilingSolved,
  l: PresetLevel,
): { points: Vec2[]; bulges?: number[]; radius?: number } | null {
  if (l.kind === 'band') return null;
  const all = boxOf(s.plan.flatMap((p) => p.outer));
  const g = l.gaps ?? inset(1);
  let [x0, x1] = span(all.x0, all.x1, l.size?.width, g.left, g.right);
  let [y0, y1] = span(all.y0, all.y1, l.size?.depth, g.bottom, g.top);
  const [table] = l.table ? tablesUnder(m, s) : [];
  if (table) {
    const c = center(table.box);
    const by = (v: number, lo: number, hi: number, w: number) => Math.min(hi - w, Math.max(lo, v - w / 2));
    const [w, d] = [x1 - x0, y1 - y0];
    [x0, y0] = [by(c.x, all.x0, all.x1, w), by(c.y, all.y0, all.y1, d)];
    [x1, y1] = [x0 + w, y0 + d];
  }
  const unit = l.ring?.points ?? [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];
  return {
    points: unit.map((p) => ({ x: x0 + p.x * (x1 - x0), y: y0 + p.y * (y1 - y0) })),
    ...(l.ring?.bulges && { bulges: [...l.ring.bulges] }),
    ...(l.radius && { radius: l.radius }),
  };
}

const unitRing = (pts: readonly Vec2[], b: LevelBox) =>
  pts.map((p) => ({ x: (p.x - b.x0) / (b.x1 - b.x0 || 1), y: (p.y - b.y0) / (b.y1 - b.y0 || 1) }));

/** Hotový podhled jako předloha pro jiné místnosti; míry kaslíků zůstávají u tvarů v projektu. */
export function presetOf(m: Model, s: CeilingSolved, name: string): CeilingPreset {
  const own = s.ceiling.levels ?? [];
  const at = (id: string) =>
    id === BASE_LEVEL ? BASE : id === FREE_EDGE ? FREE : own.findIndex((l) => l.id === id);
  // Hrana k sousednímu podhledu do jiné místnosti nepatří.
  const mine = (id: string) => at(id) >= 0 || id === BASE_LEVEL || id === FREE_EDGE;
  const levels = own.map((l): PresetLevel => {
    const bottom = s.levels.find((x) => x.id === l.id)?.bottom ?? s.bottom;
    const head = { kind: l.kind, name: l.name, lower: Math.round(s.bottom - bottom) };
    if (l.shape.kind === 'band') return { ...head, band: l.shape.width };
    const b = ringBox(l.shape);
    const { points, bulges, radius } = l.shape;
    return {
      ...head,
      size: { width: b.x1 - b.x0, depth: b.y1 - b.y0 },
      gaps: levelGaps(s.plan, b),
      ring: { points: unitRing(points, b), ...(bulges && { bulges }) },
      ...(radius && { radius }),
    };
  });
  const edges = edgeRows(m, s)
    .filter((e) => e.type.kind !== 'straight' && e.pair.every(mine))
    .map((e): PresetEdge => ({ a: at(e.pair[0]), b: at(e.pair[1]), edge: e.type.kind }));
  const walls = wallRows(m, s);
  const kinds = (list: typeof walls) => {
    const [first] = list;
    return first && first.type.kind !== 'fixed' && list.every((w) => w.type.kind === first.type.kind)
      ? first.type.kind
      : undefined;
  };
  const [all, windows] = [kinds(walls), kinds(walls.filter((w) => w.windows))];
  return {
    ...{ name, lower: 0, levels },
    edges,
    ...(all ? { walls: all } : windows && { windows }),
  };
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';

/** Má uložená předloha platný tvar? (Úložiště prohlížeče a zadání od AI.) */
export function isCeilingPreset(v: unknown): v is CeilingPreset {
  if (!isRecord(v) || typeof v['name'] !== 'string' || !num(v['lower'])) return false;
  const { levels, edges, walls, windows } = v;
  if (!Array.isArray(levels) || !Array.isArray(edges)) return false;
  const wallKind = (k: unknown) => k === undefined || CEILING_WALL_KINDS.some((x) => x === k);
  const gaps = (g: unknown) =>
    g === undefined || (isRecord(g) && ['left', 'right', 'top', 'bottom'].every((k) => num(g[k])));
  const size = (z: unknown) =>
    z === undefined || (isRecord(z) && ['width', 'depth'].every((k) => num(z[k]) && z[k] > 0));
  const ring = (r: unknown) =>
    r === undefined ||
    (isRecord(r) &&
      Array.isArray(r['points']) &&
      r['points'].length > 2 &&
      r['points'].every((p) => isRecord(p) && num(p['x']) && num(p['y'])) &&
      (r['bulges'] === undefined || (Array.isArray(r['bulges']) && r['bulges'].every(num))));
  return (
    wallKind(walls) &&
    wallKind(windows) &&
    levels.every(
      (l) =>
        isRecord(l) &&
        CEILING_LEVEL_KINDS.some((k) => k === l['kind']) &&
        num(l['lower']) &&
        [gaps(l['gaps']), size(l['size']), ring(l['ring'])].every(Boolean),
    ) &&
    edges.every(
      (e) => isRecord(e) && num(e['a']) && num(e['b']) && CEILING_EDGE_KINDS.some((k) => k === e['edge']),
    )
  );
}

/** Id strany hrany v podhledu, který z předlohy vznikl (`ids` = úrovně v pořadí předlohy). */
export const presetSide = (i: number, ids: readonly string[]): string =>
  i === BASE ? BASE_LEVEL : i === FREE ? FREE_EDGE : (ids[i] ?? '');
