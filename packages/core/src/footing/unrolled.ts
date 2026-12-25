// Rozvinutý pas (návrh základů 3.6, maketa N5): pas narovnaný po délce – x = mm od začátku pasu, y = mm nad ±0,000.
// Díly jsou z téže skladby jako tělesa (stack.ts), tady jsou i kroky tažení odskoku a prostupu.
import { unionRings, type PlanePolygon } from '../covering/polygon.ts';
import { groundLevel } from './depth.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { stepModule } from './along.ts';
import { solvedFooting, stripExtentOf, type SolvedOpening } from './foundation.ts';
import { taperOf, type PartLevel } from './levels.ts';
import { mainConcrete } from './quantities.ts';
import type { FootingPart } from './types.ts';

export interface UnrolledPart {
  readonly part: FootingPart;
  /** Hlavní beton pasu – ten, který se v odskocích překrývá. */
  readonly main: boolean;
  readonly shape: readonly PlanePolygon[];
  /** Ložné spáry tvárnic po modulu bednění. */
  readonly rows: readonly (readonly [Vec2, Vec2])[];
  /** Kde se bok láme ze svislého do zkosení. */
  readonly slopes: readonly (readonly [Vec2, Vec2])[];
}

/** Svislá hrana odskoku: spodní konec je nižší spára, horní vyšší. */
export interface UnrolledStep {
  readonly id: Id;
  readonly at: number;
  readonly drop: number;
  readonly low: number;
  readonly high: number;
}

export interface UnrolledFooting {
  readonly id: Id;
  readonly length: number;
  readonly top: number;
  readonly floor: number;
  /** Upravený terén nad ±0,000. */
  readonly ground: number;
  readonly module: number | null;
  readonly segments: readonly { readonly from: number; readonly to: number; readonly bottom: number }[];
  readonly steps: readonly UnrolledStep[];
  readonly parts: readonly UnrolledPart[];
  readonly openings: readonly SolvedOpening[];
}

interface Cell {
  readonly from: number;
  readonly to: number;
  readonly parts: readonly PartLevel[];
}

const rect = (x0: number, x1: number, z0: number, z1: number): Vec2[] => [
  { x: x0, y: z0 },
  { x: x1, y: z0 },
  { x: x1, y: z1 },
  { x: x0, y: z1 },
];

function partOf(cells: readonly Cell[], part: FootingPart, main: boolean): UnrolledPart {
  const own = cells.flatMap((c) => c.parts.filter((p) => p.part === part).map((p) => ({ ...p, c })));
  const module = part.module ?? 0;
  const rows = own.flatMap(({ z0, z1, c }) => {
    const n = module > 0 ? Math.ceil((z1 - z0) / module - 1e-6) - 1 : 0;
    return Array.from({ length: Math.max(0, n) }, (_, i) => {
      const y = z0 + (i + 1) * module;
      return [
        { x: c.from, y },
        { x: c.to, y },
      ] as const;
    });
  });
  const slopes = own.flatMap(({ c, ...level }) => {
    const y = taperOf(level)?.z0;
    if (y === undefined || y <= level.z0 || y >= level.z1) return [];
    return [
      [
        { x: c.from, y },
        { x: c.to, y },
      ] as const,
    ];
  });
  const shape = unionRings(own.map(({ z0, z1, c }) => rect(c.from, c.to, z0, z1)));
  return { part, main, shape, rows, slopes };
}

/** Pas narovnaný po délce; patka a pas bez stěny žádný nemají. */
export function unrolledFooting(m: Model, id: Id): UnrolledFooting | null {
  const s = solvedFooting(m, id);
  const extent = s && stripExtentOf(m, s);
  if (!s || s.pad || !extent) return null;
  const { length } = extent;
  const cells: readonly Cell[] = s.cells ?? [{ from: 0, to: length, parts: s.parts }];
  const segments = s.segments.map((x) => ({ from: x.from, to: x.to || length, bottom: x.bottom }));
  const main = mainConcrete(s);
  const steps = [...(s.footing.steps ?? [])].sort((a, b) => a.at - b.at);
  return {
    ...{ id, length, top: s.range.top, floor: s.floor, segments, openings: s.openings },
    ground: groundLevel(m, s.footing.storeyId),
    module: stepModule(s.type),
    parts: s.type.parts.map((p) => partOf(cells, p, p === main)),
    steps: steps.flatMap(({ id: stepId, at, drop }) => {
      // Odskok mimo konce pasu (zkrácená stěna) úsek nezaloží.
      const i = segments.findIndex((x, k) => k > 0 && x.from === at);
      const [a, b] = [segments[i - 1]?.bottom, segments[i]?.bottom];
      if (a === undefined || b === undefined) return [];
      return [{ id: stepId, at, drop, low: Math.min(a, b), high: Math.max(a, b) }];
    }),
  };
}

export interface AlongSnap {
  readonly at: number;
  readonly label: string | null;
}

/**
 * Přichycení po délce pasu; `width` = šířka taženého prostupu (hranou k sousednímu), bez ní se táhne odskok: střed, kraje prostupů a ostatní odskoky; jinak po 10 mm. */
export function snapAlong(
  u: UnrolledFooting,
  at: number,
  reach: number,
  o: { readonly free: boolean; readonly except?: Id; readonly width?: number },
): AlongSnap {
  const whole = { at: Math.round(at / (o.free ? 1 : 10)) * (o.free ? 1 : 10), label: null };
  if (o.free) return whole;
  const own = o.width ?? 0;
  const targets = [
    { at: u.length / 2, label: 'střed pasu' },
    // Odskok na odskoku stát nesmí.
    ...(o.width === undefined ? [] : u.steps.map((x) => ({ at: x.at, label: 'odskok' }))),
    ...u.openings
      .filter((x) => x.opening.id !== o.except)
      .flatMap(({ opening: { at: c, width: w, mark } }) =>
        [c - (w + own) / 2, c, c + (w + own) / 2].map((x, i) => ({
          at: x,
          label: i === 1 ? `osa ${mark}` : `kraj ${mark}`,
        })),
      ),
  ];
  const [best] = targets
    .map((t) => ({ ...t, d: Math.abs(t.at - at) }))
    .filter((t) => t.d <= reach)
    .sort((a, b) => a.d - b.d);
  return best ? { at: Math.round(best.at), label: best.label } : whole;
}

/** Výška odskoku po svislém posunu hrany (dolů = víc) na celý modul; typ bez modulu po 10 mm. */
export function draggedDrop(u: UnrolledFooting, step: UnrolledStep, dy: number): number {
  const by = u.module ?? 10;
  return Math.round((step.drop - dy) / by) * by;
}
