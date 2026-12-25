// Příprava základů pro společný výpočet (foundation.ts): hodnoty kusu, hostitel, výšky částí, u pasu délka od začátku
// a rozdělení po délce na odskoky (stack.ts).
import type { Beam } from '../beam/types.ts';
import { pathLength, pointAt } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { lengthAt } from '../opening/along.ts';
import type { Wall } from '../wall/types.ts';
import { footingRange, partLevels, wallStand, type FootingRange, type PartLevel } from './levels.ts';
import { isPad, padAxis, padGeometry, postFoot, type PadGeometry } from './pads.ts';
import {
  allFootings,
  footingBase,
  footingValues,
  hostOf,
  mainWidth,
  widthOf,
  type FootingBase,
  type FootingValues,
} from './resolve.ts';
import { stripStack, type StripStack } from './stack.ts';
import { stripShapes, WHOLE, type StripInput } from './strips.ts';
import type { Footing, FootingPart, FootingType } from './types.ts';

export const isConcrete = (m: Model, p: FootingPart): boolean =>
  !p.formwork && m.materials[p.materialId]?.category === 'Beton a potěry';

export interface Prepared {
  readonly footing: Footing;
  readonly type: FootingType;
  readonly values: FootingValues;
  readonly wall: Wall | null;
  readonly post: Beam | null;
  readonly pad: PadGeometry | null;
  readonly base: FootingBase;
  readonly range: FootingRange;
  readonly parts: readonly PartLevel[];
  readonly rest: number;
  /** Pas s odskoky nebo prostupy: délka od začátku a rozdělení po délce; ostatním stačí jedna výška. */
  readonly extent: StripExtent | null;
  readonly stack: StripStack | null;
}

/** Kde pas začíná na čáře středu nosné vrstvy (mm, volný a rohový konec záporně) a jak je celý dlouhý. */
export interface StripExtent {
  readonly start: number;
  readonly length: number;
}

const PLAIN = { extent: null, stack: null } as const;

function prepare(m: Model, f: Footing): Prepared[] {
  const type = m.footingTypes[f.typeId];
  if (!type) return [];
  const values = footingValues(type, f);
  const host = hostOf(m, f);
  const wall = host?.category === 'wall' ? host : null;
  const post = host?.category === 'beam' ? host : null;
  if (isPad(type)) {
    const pad = padGeometry(m, f, type, values, post);
    if (!pad) return [];
    const stand = { at: pad.at, foot: post ? postFoot(m, post).z : null };
    const range = footingRange(m, f, type, values, stand);
    const base: FootingBase = { path: padAxis(pad), width: 0, outward: 1 };
    const lv = partLevels(type, range.top, range.bottom);
    return [{ footing: f, type, values, wall: null, post, pad, base, range, ...lv, ...PLAIN }];
  }
  const base = footingBase(m, f, wall);
  if (!base) return [];
  const range = footingRange(m, f, type, values, wallStand(m, pointAt(base.path, 0.5), wall));
  const lv = partLevels(type, range.top, range.bottom);
  return [{ footing: f, type, values, wall, post: null, pad: null, base, range, ...lv, ...PLAIN }];
}

/** Vstup pro půdorys pasů (strips.ts); patka žádný nemá. */
export function stripInput(p: Prepared): StripInput | null {
  if (p.pad) return null;
  const { id, storeyId, status, variant, place } = p.footing;
  const { type, values, base, wall } = p;
  return { id, storeyId, status, variant, free: place.on === 'line', type, values, base, wall };
}

/**
 * Začátek a délka pasů podle obrysu nejširší části, jako by všechny pasy byly stejně hluboké – posun spáry souseda
 * tak s odskoky a prostupy nepohne.
 */
export function stripExtents(m: Model, list: readonly Prepared[]): Map<Id, StripExtent> {
  const strips = list.flatMap((p) => {
    const input = stripInput(p);
    return input ? [{ input, pieces: [{ ...WHOLE, width: mainWidth(p.type, p.base.width) }] }] : [];
  });
  const paths = new Map(list.map((p) => [p.footing.id, p.base.path]));
  return new Map(
    stripShapes(m, strips).flatMap((s) => {
      const path = paths.get(s.id);
      const at = path ? (s.pieces[0] ?? []).flat().map((q) => lengthAt(path, q)) : [];
      if (!at.length) return [];
      const start = Math.min(...at);
      return [[s.id, { start, length: Math.max(...at) - start }] as const];
    }),
  );
}

/** Hlavní betonová část pasu – ta, která se v odskoku překrývá. */
function overlapping(m: Model, p: Prepared): FootingPart | null {
  const own = p.type.parts.filter((x) => isConcrete(m, x));
  const w = (x: FootingPart) => widthOf(x.width, p.base.width);
  return own.reduce<FootingPart | null>((a, b) => (!a || w(b) > w(a) ? b : a), null);
}

/** Základy připravené k výpočtu; pasy první, patky až za nimi (v průniku drží beton pas). */
export function prepared(m: Model): Prepared[] {
  const all = allFootings(m).flatMap((f) => prepare(m, f));
  const list = [...all.filter((p) => !p.pad), ...all.filter((p) => p.pad)];
  const along = (p: Prepared) => !p.pad && !!(p.footing.steps?.length || p.footing.openings?.length);
  if (!list.some(along)) return list;
  const extents = stripExtents(m, list);
  return list.map((p) => {
    const extent = along(p) ? extents.get(p.footing.id) : undefined;
    if (!extent) return p;
    // Zlom musí ležet mezi konci čáry středu; roh a T patří krajnímu dílu.
    const limits = [1 - extent.start, pathLength(p.base.path) - 1 - extent.start] as const;
    const stack = stripStack({
      type: p.type,
      range: p.range,
      steps: p.footing.steps ?? [],
      length: extent.length,
      limits,
      overlap: p.values.stepOverlap,
      main: overlapping(m, p),
    });
    return { ...p, extent, stack, rest: Math.max(...stack.segments.map((x) => x.rest)) };
  });
}
